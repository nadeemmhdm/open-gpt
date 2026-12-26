import React, { Component, Suspense, lazy, useEffect, useMemo, useState } from 'react';
import type { ChatMessage, ProcessingPhase } from '../types';
import { OpenGptLogo } from './OpenGptLogo';
import { LinkPreviewList } from './LinkPreviewCard';
import { extractSafeUrls } from '../services/linkDirectory';
import { detectMalayalam, sanitizeUrl } from '../services/sanitizer';

const LazyMarkdownRenderer = lazy(() =>
  import('./MarkdownRenderer').then((m) => ({ default: m.MarkdownRenderer }))
);

class MarkdownErrorBoundary extends Component<
  { fallbackText: string; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallbackText: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  componentDidUpdate(prevProps: { fallbackText: string }) {
    if (prevProps.fallbackText !== this.props.fallbackText && this.state.hasError) {
      this.setState({ hasError: false });
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed">
          {this.props.fallbackText}
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Converts Markdown/LaTeX assistant text into clean natural speech text
 * so the browser reads answers smoothly instead of saying "asterisk" or "backtick".
 */
function toSpeakableText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\$\$[\s\S]*?\$\$/g, ' Equation. ')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface MessageBubbleProps {
  message: ChatMessage;
  isLatestAssistant: boolean;
  isGenerating: boolean;
  processingPhase: ProcessingPhase;
  statusText: string;
  onCopy: (content: string) => void;
  onEditUserMessage: (message: ChatMessage, newContent: string) => void;
  onRegenerate: (message: ChatMessage) => void;
  onContinue: (message: ChatMessage) => void;
  onStop: () => void;
  onFeedback: (messageId: string, feedback: 'like' | 'dislike') => void;
  onReport: (message: ChatMessage) => void;
  onShare: (message: ChatMessage) => void;
  onRetry: (message: ChatMessage) => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

const SOURCE_BADGES: Record<
  NonNullable<ChatMessage['sourceType']>,
  { icon: string; label: string }
> = {
  math: { icon: 'bx-calculator', label: 'Exact math engine' },
  search: { icon: 'bx-globe', label: 'Public web info' },
  hybrid: { icon: 'bxs-magic-wand', label: 'Open Lite + public sources' },
  llm: { icon: 'bx-chip', label: 'Open Lite' },
};

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isLatestAssistant,
  isGenerating,
  processingPhase,
  statusText,
  onCopy,
  onEditUserMessage,
  onRegenerate,
  onContinue,
  onStop,
  onFeedback,
  onReport,
  onShare,
  onRetry,
}) => {
  const [copied, setCopied] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isEditingUser, setIsEditingUser] = useState(false);
  const [editedText, setEditedText] = useState(message.content);

  const previewUrls = useMemo(() => extractSafeUrls(message.content, 3), [message.content]);

  // Stop speech cleanly if this message unmounts while speaking
  useEffect(() => {
    return () => {
      if (isSpeaking && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSpeaking]);

  const handleCopy = () => {
    onCopy(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleToggleSpeak = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;

    if (isSpeaking) {
      synth.cancel();
      setIsSpeaking(false);
      return;
    }

    const speakText = toSpeakableText(message.content);
    if (!speakText) return;

    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(speakText);
    const isMl = detectMalayalam(speakText);
    utterance.lang = isMl ? 'ml-IN' : 'en-US';
    utterance.rate = 1.0;

    const voices = synth.getVoices();
    const preferredVoice = isMl
      ? voices.find((v) => v.lang.toLowerCase().startsWith('ml'))
      : voices.find((v) => v.lang.toLowerCase() === 'en-us' || v.lang.toLowerCase() === 'en-gb') ??
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    synth.speak(utterance);
  };

  if (message.role === 'user') {
    const handleSaveResend = (e?: React.FormEvent) => {
      e?.preventDefault();
      const trimmed = editedText.trim();
      if (!trimmed) return;
      setIsEditingUser(false);
      onEditUserMessage(message, trimmed);
    };

    return (
      <article className="flex justify-end animate-fade-slide group" aria-label="User message">
        <div className="max-w-[88%] sm:max-w-[78%] w-full flex flex-col items-end">
          {isEditingUser ? (
            <form
              onSubmit={handleSaveResend}
              className="w-full rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent)] p-3 shadow-[var(--shadow-md)]"
            >
              <textarea
                autoFocus
                rows={3}
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setIsEditingUser(false);
                    setEditedText(message.content);
                  }
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    handleSaveResend();
                  }
                }}
                aria-label="Edit your message"
                className="w-full resize-y bg-transparent text-sm text-[var(--text-primary)] leading-relaxed outline-none"
              />
              <div className="mt-2.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingUser(false);
                    setEditedText(message.content);
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!editedText.trim()}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] disabled:opacity-45 cursor-pointer"
                >
                  <i className="bx bx-send text-sm" aria-hidden="true" />
                  Save &amp; Resend
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="px-4 py-3 rounded-2xl rounded-br-md bg-[var(--bg-user-bubble)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)] text-[0.95rem] leading-relaxed whitespace-pre-wrap break-words">
                {message.content}
              </div>
              {previewUrls.length > 0 && <LinkPreviewList urls={previewUrls} align="right" />}
              <div className="mt-1 flex items-center gap-2 pr-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditedText(message.content);
                    setIsEditingUser(true);
                  }}
                  title="Edit and resend"
                  aria-label="Edit and resend message"
                  className="inline-flex items-center p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                >
                  <i className="bx bx-edit-alt text-[15px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  title="Copy message"
                  aria-label="Copy message"
                  className="inline-flex items-center p-0.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all cursor-pointer"
                >
                  <i className={`bx ${copied ? 'bx-check text-emerald-500' : 'bx-copy'} text-sm`} aria-hidden="true" />
                </button>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {formatTime(message.timestamp)}
                </span>
              </div>
            </>
          )}
        </div>
      </article>
    );
  }

  const isStreamingThis = message.status === 'streaming' && isGenerating;
  const badge = message.sourceType ? SOURCE_BADGES[message.sourceType] : null;
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

  return (
    <article
      className="flex gap-3 sm:gap-3.5 items-start animate-fade-slide group"
      aria-label="Assistant message"
    >
      <div className="mt-0.5 shrink-0">
        <OpenGptLogo size={30} active={isStreamingThis} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <span className="font-display font-semibold text-xs text-[var(--text-primary)]">
            Open GPT
          </span>
          {badge && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--bg-muted)] text-[var(--text-secondary)]">
              <i className={`bx ${badge.icon} text-xs text-[var(--accent)]`} aria-hidden="true" />
              {badge.label}
            </span>
          )}
          {message.status === 'stopped' && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--force-soft)] text-[var(--force)]">
              <i className="bx bx-stop-circle text-xs" aria-hidden="true" />
              Stopped early
            </span>
          )}
          <span className="text-[11px] text-[var(--text-muted)] ml-auto">
            {formatTime(message.timestamp)}
          </span>
        </div>

        {isStreamingThis && !message.content.trim() && (
          <div className="py-2">
            <div className="inline-flex items-center gap-2.5 text-sm text-[var(--text-secondary)]">
              <span className="inline-flex gap-1" aria-hidden="true">
                <span className="typing-dot" />
                <span className="typing-dot" />
                <span className="typing-dot" />
              </span>
              <span>
                {statusText ||
                  (processingPhase === 'calculating'
                    ? 'Checking the calculation...'
                    : processingPhase === 'searching'
                      ? 'Looking for relevant information...'
                      : processingPhase === 'coding'
                        ? 'Understanding your code...'
                        : 'Preparing your response...')}
              </span>
            </div>
            <div className="mt-3 space-y-2 max-w-md" aria-hidden="true">
              <div className="h-3 rounded-full skeleton-bar w-full" />
              <div className="h-3 rounded-full skeleton-bar w-4/5" />
            </div>
          </div>
        )}

        {message.status === 'error' ? (
          <div className="p-3.5 rounded-2xl border border-[var(--danger)]/30 bg-red-500/8 text-sm text-[var(--text-primary)]">
            <div className="flex items-start gap-2">
              <i className="bx bx-error-circle text-lg text-[var(--danger)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-medium text-[var(--danger)]">Could not generate a response</p>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {message.errorMessage || 'An unexpected error occurred while running Open Lite.'}
                </p>
                <button
                  type="button"
                  onClick={() => onRetry(message)}
                  className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
                >
                  <i className="bx bx-refresh text-sm" aria-hidden="true" />
                  Retry
                </button>
              </div>
            </div>
          </div>
        ) : (
          message.content.trim().length > 0 && (
            <div className="text-[var(--text-primary)]">
              <MarkdownErrorBoundary fallbackText={message.content}>
                <Suspense
                  fallback={
                    <div className="whitespace-pre-wrap text-[0.95rem] leading-relaxed">
                      {message.content}
                    </div>
                  }
                >
                  <LazyMarkdownRenderer content={message.content} streaming={isStreamingThis} />
                </Suspense>
              </MarkdownErrorBoundary>
            </div>
          )
        )}

        {previewUrls.length > 0 && message.status !== 'error' && (
          <LinkPreviewList urls={previewUrls} align="left" />
        )}

        {message.sources && message.sources.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.sources.map((src, idx) => {
              const safeHref = sanitizeUrl(src.url);
              if (!safeHref || previewUrls.includes(safeHref)) return null;
              return (
                <a
                  key={`${safeHref}-${idx}`}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1.5 max-w-xs px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors shadow-[var(--shadow-sm)]"
                  title={src.snippet || src.title}
                >
                  <i className="bx bx-link text-sm text-[var(--accent)] shrink-0" aria-hidden="true" />
                  <span className="truncate">{src.title}</span>
                </a>
              );
            })}
          </div>
        )}

        <div
          className={`mt-2 flex flex-wrap items-center gap-1 transition-opacity ${
            isLatestAssistant || isStreamingThis || isSpeaking || message.feedback
              ? 'opacity-100'
              : 'opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100'
          }`}
        >
          {isStreamingThis ? (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--force-soft)] text-[var(--force)] hover:bg-[var(--force)] hover:text-white transition-colors cursor-pointer"
              title="Stop generating"
            >
              <i className="bx bx-stop-circle text-sm" aria-hidden="true" />
              Stop
            </button>
          ) : (
            <>
              {message.content.trim().length > 0 && (
                <>
                  {canSpeak && (
                    <ActionBtn
                      icon={isSpeaking ? 'bx-stop-circle text-[var(--accent)]' : 'bx-volume-full'}
                      label={isSpeaking ? 'Stop speaking' : 'Speak'}
                      iconOnly={!isSpeaking}
                      alwaysShowLabel={isSpeaking}
                      onClick={handleToggleSpeak}
                      active={isSpeaking}
                    />
                  )}
                  {/* Copy: strictly icon-only before AND after copying */}
                  <ActionBtn
                    icon={copied ? 'bx-check text-emerald-500' : 'bx-copy'}
                    label={copied ? 'Copied' : 'Copy'}
                    iconOnly
                    onClick={handleCopy}
                  />
                  <ActionBtn
                    icon="bx-refresh"
                    label="Regenerate"
                    iconOnly
                    onClick={() => onRegenerate(message)}
                    disabled={isGenerating}
                  />
                  {message.sourceType !== 'math' && (
                    <ActionBtn
                      icon="bx-play-circle"
                      label="Continue"
                      iconOnly
                      onClick={() => onContinue(message)}
                      disabled={isGenerating}
                    />
                  )}

                  {/* Like & Dislike: Icon only by default; label appears ONLY when clicked/active */}
                  <ActionBtn
                    icon={message.feedback === 'like' ? 'bxs-like text-[var(--accent)]' : 'bx-like'}
                    label="Helpful"
                    iconOnly={message.feedback !== 'like'}
                    alwaysShowLabel={message.feedback === 'like'}
                    onClick={() => onFeedback(message.id, 'like')}
                    active={message.feedback === 'like'}
                  />
                  <ActionBtn
                    icon={
                      message.feedback === 'dislike'
                        ? 'bxs-dislike text-[var(--force)]'
                        : 'bx-dislike'
                    }
                    label="Not helpful"
                    iconOnly={message.feedback !== 'dislike'}
                    alwaysShowLabel={message.feedback === 'dislike'}
                    onClick={() => onFeedback(message.id, 'dislike')}
                    active={message.feedback === 'dislike'}
                  />

                  <ActionBtn
                    icon="bx-flag"
                    label="Report"
                    iconOnly
                    onClick={() => onReport(message)}
                  />
                  <ActionBtn
                    icon="bx-share-alt"
                    label="Share"
                    iconOnly
                    onClick={() => onShare(message)}
                  />
                </>
              )}
              {message.status === 'error' && (
                <ActionBtn
                  icon="bx-revision"
                  label="Retry"
                  iconOnly
                  onClick={() => onRetry(message)}
                  disabled={isGenerating}
                />
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
};

interface ActionBtnProps {
  icon: string;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  iconOnly?: boolean;
  alwaysShowLabel?: boolean;
}

const ActionBtn: React.FC<ActionBtnProps> = ({
  icon,
  label,
  onClick,
  active,
  disabled,
  iconOnly = false,
  alwaysShowLabel = false,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
    aria-pressed={active}
    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
      disabled
        ? 'opacity-40 cursor-not-allowed text-[var(--text-muted)]'
        : active
          ? 'bg-[var(--bg-muted)] text-[var(--text-primary)] cursor-pointer'
          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer'
    }`}
  >
    <i className={`bx ${icon} text-[15px]`} aria-hidden="true" />
    {!iconOnly && (
      <span className={alwaysShowLabel ? 'inline' : 'hidden md:inline'}>{label}</span>
    )}
  </button>
);

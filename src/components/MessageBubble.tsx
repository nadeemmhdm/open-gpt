import React, { Suspense, lazy, useState } from 'react';
import type { ChatMessage, ProcessingPhase } from '../types';
import { OpenGptLogo } from './OpenGptLogo';
import { sanitizeUrl } from '../services/sanitizer';

const LazyMarkdownRenderer = lazy(() =>
  import('./MarkdownRenderer').then((m) => ({ default: m.MarkdownRenderer }))
);

interface MessageBubbleProps {
  message: ChatMessage;
  isLatestAssistant: boolean;
  isGenerating: boolean;
  processingPhase: ProcessingPhase;
  statusText: string;
  onCopy: (content: string) => void;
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
  hybrid: { icon: 'bxs-magic-wand', label: 'Local AI + public sources' },
  llm: { icon: 'bx-chip', label: 'On-device AI' },
};

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isLatestAssistant,
  isGenerating,
  processingPhase,
  statusText,
  onCopy,
  onRegenerate,
  onContinue,
  onStop,
  onFeedback,
  onReport,
  onShare,
  onRetry,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopy(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  if (message.role === 'user') {
    return (
      <article className="flex justify-end animate-fade-slide" aria-label="User message">
        <div className="max-w-[85%] sm:max-w-[75%]">
          <div className="px-4 py-3 rounded-2xl rounded-br-md bg-[var(--bg-user-bubble)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)] text-[0.95rem] leading-relaxed whitespace-pre-wrap break-words">
            {message.content}
          </div>
          <div className="mt-1 flex justify-end text-[11px] text-[var(--text-muted)] pr-1">
            {formatTime(message.timestamp)}
          </div>
        </div>
      </article>
    );
  }

  const isStreamingThis = message.status === 'streaming' && isGenerating;
  const badge = message.sourceType ? SOURCE_BADGES[message.sourceType] : null;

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
                  {message.errorMessage || 'An unexpected error occurred while running the local AI model.'}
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
              <Suspense
                fallback={
                  <div className="whitespace-pre-wrap text-[0.95rem] leading-relaxed">
                    {message.content}
                  </div>
                }
              >
                <LazyMarkdownRenderer content={message.content} streaming={isStreamingThis} />
              </Suspense>
            </div>
          )
        )}

        {message.sources && message.sources.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {message.sources.map((src, idx) => {
              const safeHref = sanitizeUrl(src.url);
              if (!safeHref) return null;
              return (
                <a
                  key={`${safeHref}-${idx}`}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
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
            isLatestAssistant || isStreamingThis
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
                  <ActionBtn
                    icon={copied ? 'bx-check text-emerald-500' : 'bx-copy'}
                    label={copied ? 'Copied' : 'Copy'}
                    onClick={handleCopy}
                  />
                  <ActionBtn
                    icon="bx-refresh"
                    label="Regenerate"
                    onClick={() => onRegenerate(message)}
                    disabled={isGenerating}
                  />
                  {message.sourceType !== 'math' && (
                    <ActionBtn
                      icon="bx-play-circle"
                      label="Continue"
                      onClick={() => onContinue(message)}
                      disabled={isGenerating}
                    />
                  )}
                  <ActionBtn
                    icon={message.feedback === 'like' ? 'bxs-like text-[var(--accent)]' : 'bx-like'}
                    label="Helpful"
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
                    onClick={() => onFeedback(message.id, 'dislike')}
                    active={message.feedback === 'dislike'}
                  />
                  <ActionBtn
                    icon="bx-flag"
                    label="Report"
                    onClick={() => onReport(message)}
                  />
                  <ActionBtn
                    icon="bx-share-alt"
                    label="Share"
                    onClick={() => onShare(message)}
                  />
                </>
              )}
              {message.status === 'error' && (
                <ActionBtn
                  icon="bx-revision"
                  label="Retry"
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
}

const ActionBtn: React.FC<ActionBtnProps> = ({ icon, label, onClick, active, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
      disabled
        ? 'opacity-40 cursor-not-allowed text-[var(--text-muted)]'
        : active
          ? 'bg-[var(--bg-muted)] text-[var(--text-primary)] cursor-pointer'
          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] cursor-pointer'
    }`}
  >
    <i className={`bx ${icon} text-[15px]`} aria-hidden="true" />
    <span className="hidden md:inline">{label}</span>
  </button>
);

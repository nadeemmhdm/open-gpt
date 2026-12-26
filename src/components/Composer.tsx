import React, { useEffect, useRef, useState } from 'react';
import type { QueueItem, ResponseStyleId } from '../types';
import { RESPONSE_STYLES } from '../config/models';
import { MAX_PROMPT_LENGTH } from '../services/sanitizer';

interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onQueue: () => void;
  onForceSend: () => void;
  onStop: () => void;
  isGenerating: boolean;
  queue: QueueItem[];
  onEditQueueItem: (id: string, newPrompt: string) => void;
  onForceSendQueueItem: (id: string) => void;
  onCancelQueueItem: (id: string) => void;
  style: ResponseStyleId;
  onStyleChange: (style: ResponseStyleId) => void;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  autoSpeakEnabled: boolean;
  onToggleAutoSpeak: () => void;
  centered?: boolean;
  placeholder?: string;
}

export const Composer: React.FC<ComposerProps> = ({
  value,
  onChange,
  onSend,
  onQueue,
  onForceSend,
  onStop,
  isGenerating,
  queue,
  onEditQueueItem,
  onForceSendQueueItem,
  onCancelQueueItem,
  style,
  onStyleChange,
  webSearchEnabled,
  onToggleWebSearch,
  autoSpeakEnabled,
  onToggleAutoSpeak,
  centered = false,
  placeholder = 'Ask Open Lite anything — math, code, ideas, or മലയാളം...',
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const styleMenuRef = useRef<HTMLDivElement>(null);
  const [styleOpen, setStyleOpen] = useState(false);

  // Inline queue item edit state
  const [editingQueueId, setEditingQueueId] = useState<string | null>(null);
  const [editingQueueText, setEditingQueueText] = useState('');

  const activeStyle = RESPONSE_STYLES.find((s) => s.id === style) ?? RESPONSE_STYLES[0];
  const hasText = value.trim().length > 0;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (styleMenuRef.current && !styleMenuRef.current.contains(e.target as Node)) {
        setStyleOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!hasText) return;
      if (isGenerating) {
        if (e.ctrlKey || e.metaKey) {
          onForceSend();
        } else {
          onQueue();
        }
      } else {
        onSend();
      }
    }
  };

  const startQueueEdit = (item: QueueItem) => {
    setEditingQueueId(item.id);
    setEditingQueueText(item.prompt);
  };

  const saveQueueEdit = () => {
    if (editingQueueId && editingQueueText.trim()) {
      onEditQueueItem(editingQueueId, editingQueueText.trim());
    }
    setEditingQueueId(null);
    setEditingQueueText('');
  };

  return (
    <div className={`w-full ${centered ? 'max-w-2xl mx-auto' : 'max-w-3xl mx-auto'}`}>
      {/* Pending Queue Items with Edit, Force Send, and Cancel */}
      {queue.length > 0 && (
        <div
          className="mb-2 flex flex-col gap-1.5 animate-fade-slide"
          aria-live="polite"
          aria-label="Queued messages"
        >
          {queue.map((item, idx) => {
            const isEditing = editingQueueId === item.id;
            return (
              <div
                key={item.id}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2 px-3 py-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/25 text-xs text-[var(--text-primary)]"
              >
                <i className="bx bx-time-five text-sm text-[var(--accent)] shrink-0" aria-hidden="true" />
                <span className="font-semibold text-[var(--accent)] shrink-0">
                  Queued #{idx + 1}:
                </span>

                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveQueueEdit();
                    }}
                    className="flex flex-1 min-w-[180px] items-center gap-1.5"
                  >
                    <input
                      autoFocus
                      type="text"
                      value={editingQueueText}
                      onChange={(e) => setEditingQueueText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') {
                          setEditingQueueId(null);
                          setEditingQueueText('');
                        }
                      }}
                      aria-label="Edit queued message"
                      className="flex-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--accent)] text-xs text-[var(--text-primary)] outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--text-on-accent)] text-[11px] font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingQueueId(null);
                        setEditingQueueText('');
                      }}
                      className="px-2 py-1 rounded-lg bg-[var(--bg-muted)] text-[var(--text-secondary)] text-[11px] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="truncate flex-1 min-w-[100px]">{item.prompt}</span>
                    <div className="flex items-center gap-1 shrink-0 ml-auto">
                      <button
                        type="button"
                        onClick={() => startQueueEdit(item)}
                        className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] font-medium transition-colors cursor-pointer"
                        aria-label="Edit queued message"
                        title="Edit queued message"
                      >
                        <i className="bx bx-edit-alt text-sm" aria-hidden="true" />
                        <span className="hidden sm:inline">Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onForceSendQueueItem(item.id)}
                        className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-[var(--force)] hover:bg-[var(--force-hover)] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                        aria-label="Force send queued message now"
                        title="Stop current response and send this queued message immediately"
                      >
                        <i className="bx bx-fast-forward text-sm" aria-hidden="true" />
                        <span className="hidden sm:inline">Force Send</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCancelQueueItem(item.id)}
                        className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                        aria-label="Cancel queued message"
                        title="Remove from queue"
                      >
                        <i className="bx bx-x text-base" aria-hidden="true" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="glass-panel rounded-3xl shadow-[var(--shadow-md)] focus-within:border-[var(--accent)]/70 focus-within:ring-2 focus-within:ring-[var(--accent-soft)] focus-within:shadow-[var(--shadow-lg)] transition-all">
        <div className="px-4 pt-3 pb-1">
          <textarea
            ref={textareaRef}
            rows={centered ? 2 : 1}
            maxLength={MAX_PROMPT_LENGTH}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              isGenerating
                ? 'Type your next question to queue, or use Force Send...'
                : placeholder
            }
            aria-label="Message Open GPT"
            className="w-full resize-none bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-[0.95rem] leading-relaxed outline-none focus:outline-none focus-visible:outline-none max-h-[180px] custom-scroll"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <div ref={styleMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setStyleOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-muted)]/75 hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                title={`Response style: ${activeStyle.label}`}
                aria-expanded={styleOpen}
              >
                <i className={`bx ${activeStyle.icon} text-sm text-[var(--accent)]`} aria-hidden="true" />
                <span>{activeStyle.shortLabel}</span>
                <i className="bx bx-chevron-down text-xs opacity-70" aria-hidden="true" />
              </button>

              {styleOpen && (
                <div
                  className="absolute left-0 bottom-full mb-2 w-60 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)] p-1.5 z-50 animate-fade-slide"
                  role="menu"
                >
                  <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Response Style
                  </div>
                  {RESPONSE_STYLES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onStyleChange(opt.id);
                        setStyleOpen(false);
                      }}
                      className={`w-full flex items-start gap-2.5 text-left px-2.5 py-2 rounded-xl transition-colors cursor-pointer ${
                        opt.id === style
                          ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'hover:bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <i
                        className={`bx ${opt.icon} text-base mt-0.5 ${
                          opt.id === style ? 'text-[var(--accent)]' : ''
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        <span className="block text-xs font-semibold text-[var(--text-primary)]">
                          {opt.label}
                        </span>
                        <span className="block text-[10px] text-[var(--text-muted)] leading-snug">
                          {opt.description}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleWebSearch}
              aria-pressed={webSearchEnabled}
              title={
                webSearchEnabled
                  ? 'Live public web search is enabled'
                  : 'Live public web search is paused'
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                webSearchEnabled
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'bg-[var(--bg-muted)]/60 text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <i className="bx bx-globe text-sm" aria-hidden="true" />
              <span className="hidden sm:inline">Search</span>
            </button>

            <button
              type="button"
              onClick={onToggleAutoSpeak}
              aria-pressed={autoSpeakEnabled}
              title={
                autoSpeakEnabled
                  ? 'Auto-speak enabled: AI answers will be read aloud after generating'
                  : 'Enable auto-speak to read AI answers aloud automatically'
              }
              aria-label={autoSpeakEnabled ? 'Disable auto-speak' : 'Enable auto-speak'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                autoSpeakEnabled
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'bg-[var(--bg-muted)]/60 text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <i
                className={`bx ${autoSpeakEnabled ? 'bx-volume-full' : 'bx-volume-mute'} text-sm`}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">{autoSpeakEnabled ? 'Speak' : 'Muted'}</span>
            </button>

            {value.length > MAX_PROMPT_LENGTH * 0.75 && (
              <span
                className={`text-[10px] font-mono px-2 ${
                  value.length >= MAX_PROMPT_LENGTH
                    ? 'text-[var(--danger)] font-semibold'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {value.length.toLocaleString()}/{MAX_PROMPT_LENGTH.toLocaleString()}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {isGenerating ? (
              <>
                <button
                  type="button"
                  onClick={onStop}
                  title="Stop generating"
                  aria-label="Stop generating"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--bg-muted)] hover:bg-[var(--border-strong)] text-[var(--text-primary)] transition-all cursor-pointer"
                >
                  <i className="bx bx-stop text-base" aria-hidden="true" />
                  <span className="hidden sm:inline">Stop</span>
                </button>

                {hasText && (
                  <>
                    <button
                      type="button"
                      onClick={onQueue}
                      title="Queue message (sends automatically when current response finishes)"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--accent-soft)] hover:bg-[var(--accent)] text-[var(--accent)] hover:text-[var(--text-on-accent)] transition-all cursor-pointer"
                    >
                      <i className="bx bx-list-plus text-base" aria-hidden="true" />
                      Queue
                    </button>
                    <button
                      type="button"
                      onClick={onForceSend}
                      title="Force Send: stop current response and send immediately (Ctrl+Enter)"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-[var(--force)] hover:bg-[var(--force-hover)] text-white shadow-[var(--shadow-sm)] transition-all active:scale-95 cursor-pointer"
                    >
                      <i className="bx bx-fast-forward text-base" aria-hidden="true" />
                      Force Send
                    </button>
                  </>
                )}

                {!hasText && (
                  <button
                    type="button"
                    disabled
                    aria-label="Normal send disabled while generating"
                    title="Wait for current response or type a message to Queue / Force Send"
                    className="w-9 h-9 rounded-full inline-flex items-center justify-center bg-[var(--bg-muted)] text-[var(--text-muted)] opacity-55 cursor-not-allowed"
                  >
                    <i className="bx bx-up-arrow-alt text-xl" aria-hidden="true" />
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={onSend}
                disabled={!hasText}
                aria-label="Send message"
                title="Send message (Enter)"
                className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-all ${
                  hasText
                    ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)] hover:scale-105 active:scale-95 cursor-pointer'
                    : 'bg-[var(--bg-muted)] text-[var(--text-muted)] cursor-not-allowed'
                }`}
              >
                <i className="bx bx-up-arrow-alt text-xl" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
        Powered by Open Lite · Verify important facts ·{' '}
        <span className="hidden sm:inline">Enter to send, Shift+Enter for new line</span>
        <span className="sm:hidden">No login required</span>
      </p>
    </div>
  );
};

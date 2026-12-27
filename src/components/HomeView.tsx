import React, { useState } from 'react';
import type { QueueItem, ResponseStyleId } from '../types';
import {
  QUICK_ACTION_CARDS,
  SUGGESTED_PROMPTS,
  formatGreeting,
  getTimeSubtitle,
} from '../config/models';
import { OpenGptLogo } from './OpenGptLogo';
import { Composer } from './Composer';

interface HomeViewProps {
  displayName: string;
  composerValue: string;
  onComposerChange: (val: string) => void;
  onSend: (overridePrompt?: string, overrideStyle?: ResponseStyleId) => void;
  onQueue: () => void;
  onForceSend: () => void;
  onStop: () => void;
  isGenerating: boolean;
  queue: QueueItem[];
  onEditQueueItem: (id: string, newPrompt: string) => void;
  onForceSendQueueItem: (id: string) => void;
  onCancelQueueItem: (id: string) => void;
  style: ResponseStyleId;
  onStyleChange: (s: ResponseStyleId) => void;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  autoSpeakEnabled: boolean;
  onToggleAutoSpeak: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  displayName,
  composerValue,
  onComposerChange,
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
}) => {
  const [greetingSeed, setGreetingSeed] = useState(() => Math.floor(Math.random() * 100));
  const greeting = formatGreeting(displayName, greetingSeed);
  const subtitle = getTimeSubtitle();

  return (
    <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scroll px-4 sm:px-6 flex flex-col">
      <div className="w-full max-w-3xl mx-auto my-auto py-8 sm:py-12 animate-fade-slide">
        {/* Clean Editorial Hero */}
        <div className="text-center mb-7">
          <div className="logo-halo inline-flex items-center justify-center mb-4">
            <OpenGptLogo size={54} active={isGenerating} />
          </div>

          <h1 className="font-display text-3xl sm:text-[2.55rem] font-bold tracking-tight text-[var(--text-primary)] leading-[1.14]">
            {greeting}
          </h1>

          <p className="mt-2.5 text-sm sm:text-[0.96rem] text-[var(--text-secondary)] max-w-lg mx-auto leading-relaxed">
            {subtitle}
          </p>

          <button
            type="button"
            onClick={() => setGreetingSeed((s) => s + 1)}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            title="Show another greeting and new examples"
          >
            <i className="bx bx-shuffle text-xs" aria-hidden="true" />
            Shuffle ideas
          </button>
        </div>

        {/* Focal Command Composer */}
        <Composer
          centered
          value={composerValue}
          onChange={onComposerChange}
          onSend={() => onSend()}
          onQueue={onQueue}
          onForceSend={onForceSend}
          onStop={onStop}
          isGenerating={isGenerating}
          queue={queue}
          onEditQueueItem={onEditQueueItem}
          onForceSendQueueItem={onForceSendQueueItem}
          onCancelQueueItem={onCancelQueueItem}
          style={style}
          onStyleChange={onStyleChange}
          webSearchEnabled={webSearchEnabled}
          onToggleWebSearch={onToggleWebSearch}
          autoSpeakEnabled={autoSpeakEnabled}
          onToggleAutoSpeak={onToggleAutoSpeak}
        />

        {/* Compact Capability Strip (restrained hairlines instead of heavy stock card grid) */}
        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-2">
          {QUICK_ACTION_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onSend(card.prompt, card.style)}
              className="og-card group flex items-start gap-2.5 text-left px-3 py-2.5 rounded-xl bg-[var(--bg-surface)]/80 hover:bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/40 transition-colors cursor-pointer"
            >
              <span
                className="w-7 h-7 rounded-lg shrink-0 inline-flex items-center justify-center mt-0.5 transition-transform group-hover:scale-105"
                style={{ backgroundColor: `${card.accent}16`, color: card.accent }}
              >
                <i className={`bx ${card.icon} text-base`} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-xs font-semibold text-[var(--text-primary)] truncate">
                  {card.title}
                </span>
                <span className="block text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {card.subtitle}
                </span>
              </span>
            </button>
          ))}
        </div>

        {/* Concise Suggested Prompts */}
        <div className="mt-4 flex flex-wrap justify-center gap-1.5">
          {[0, 1, 2, 3].map((i) => SUGGESTED_PROMPTS[(greetingSeed + i) % SUGGESTED_PROMPTS.length]).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSend(q)}
              className="px-2.5 py-1 rounded-full text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent hover:bg-[var(--accent-soft)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/35 transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Quiet Trust Strip */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <i className="bx bx-lock-alt text-xs text-[var(--accent)]" aria-hidden="true" />
            AES-GCM local encryption
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="bx bx-time text-xs text-[var(--accent)]" aria-hidden="true" />
            30-day auto-delete
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="bx bx-calculator text-xs text-[var(--accent)]" aria-hidden="true" />
            Exact math engine
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="bx bx-conversation text-xs text-[var(--accent)]" aria-hidden="true" />
            EN &amp; മലയാളം
          </span>
        </div>
      </div>
    </div>
  );
};

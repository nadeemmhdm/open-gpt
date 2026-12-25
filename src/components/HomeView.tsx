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
}) => {
  const [greetingSeed, setGreetingSeed] = useState(() => Math.floor(Math.random() * 100));
  const greeting = formatGreeting(displayName, greetingSeed);
  const subtitle = getTimeSubtitle();

  return (
    // Uses flex-col + my-auto (NOT justify-center on scroll container!) so tall mobile
    // content ALWAYS starts safely at the top and never clips the logo or greeting.
    <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scroll px-3.5 sm:px-6 flex flex-col">
      <div className="w-full max-w-3xl mx-auto my-auto py-5 sm:py-10 animate-fade-slide">
        {/* Hero Brand & Dynamic Greeting */}
        <div className="text-center mb-5 sm:mb-7">
          <div className="inline-flex items-center justify-center mb-3.5 sm:mb-5">
            <OpenGptLogo size={52} active={isGenerating} />
          </div>

          <h1 className="font-display text-2xl sm:text-4xl lg:text-[2.6rem] font-bold tracking-tight text-[var(--text-primary)] leading-[1.18] px-1">
            {greeting}
          </h1>

          <p className="mt-2 sm:mt-3 text-[13px] sm:text-[0.98rem] text-[var(--text-secondary)] max-w-xl mx-auto leading-relaxed px-2">
            {subtitle}
          </p>

          <button
            type="button"
            onClick={() => setGreetingSeed((s) => s + 1)}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            title="Show another greeting"
          >
            <i className="bx bx-shuffle text-xs" aria-hidden="true" />
            Refresh greeting
          </button>
        </div>

        {/* Centered Prompt Composer */}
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
        />

        {/* Quick Action Cards */}
        <div className="mt-5 sm:mt-7 grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {QUICK_ACTION_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onSend(card.prompt, card.style)}
              className="group text-left p-3 sm:p-3.5 rounded-2xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/40 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <span
                className="w-8 h-8 rounded-xl inline-flex items-center justify-center mb-2 transition-transform group-hover:scale-105"
                style={{ backgroundColor: `${card.accent}18`, color: card.accent }}
              >
                <i className={`bx ${card.icon} text-lg`} aria-hidden="true" />
              </span>
              <span className="block font-display text-[13px] sm:text-sm font-semibold text-[var(--text-primary)]">
                {card.title}
              </span>
              <span className="block text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                {card.subtitle}
              </span>
            </button>
          ))}
        </div>

        {/* Suggested Questions */}
        <div className="mt-4 sm:mt-5 flex flex-wrap justify-center gap-1.5 sm:gap-2 pb-2">
          {SUGGESTED_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSend(q)}
              className="px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)]/80 hover:bg-[var(--accent-soft)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/30 transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

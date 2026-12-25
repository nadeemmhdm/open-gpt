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
  onCancelQueueItem: (id: string) => void;
  style: ResponseStyleId;
  onStyleChange: (s: ResponseStyleId) => void;
  webSearchEnabled: boolean;
  onToggleWebSearch: () => void;
  knowledgeEnabled: boolean;
  onToggleKnowledge: () => void;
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
  onCancelQueueItem,
  style,
  onStyleChange,
  webSearchEnabled,
  onToggleWebSearch,
  knowledgeEnabled,
  onToggleKnowledge,
}) => {
  const [greetingSeed, setGreetingSeed] = useState(() => Math.floor(Math.random() * 100));
  const greeting = formatGreeting(displayName, greetingSeed);
  const subtitle = getTimeSubtitle();

  return (
    <div className="flex-1 overflow-y-auto custom-scroll flex flex-col justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-3xl mx-auto animate-fade-slide">
        {/* Hero Brand & Dynamic Greeting */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center mb-5">
            <OpenGptLogo size={58} active={isGenerating} />
          </div>

          <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-[var(--text-primary)] leading-[1.15]">
            {greeting}
          </h1>

          <p className="mt-3 text-sm sm:text-[0.98rem] text-[var(--text-secondary)] max-w-xl mx-auto leading-relaxed">
            {subtitle}
          </p>

          <button
            type="button"
            onClick={() => setGreetingSeed((s) => s + 1)}
            className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors cursor-pointer"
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
          onCancelQueueItem={onCancelQueueItem}
          style={style}
          onStyleChange={onStyleChange}
          webSearchEnabled={webSearchEnabled}
          onToggleWebSearch={onToggleWebSearch}
          knowledgeEnabled={knowledgeEnabled}
          onToggleKnowledge={onToggleKnowledge}
        />

        {/* Quick Action Cards */}
        <div className="mt-7 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {QUICK_ACTION_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onSend(card.prompt, card.style)}
              className="group text-left p-3.5 rounded-2xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/40 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <span
                className="w-8 h-8 rounded-xl inline-flex items-center justify-center mb-2.5 transition-transform group-hover:scale-105"
                style={{ backgroundColor: `${card.accent}18`, color: card.accent }}
              >
                <i className={`bx ${card.icon} text-lg`} aria-hidden="true" />
              </span>
              <span className="block font-display text-sm font-semibold text-[var(--text-primary)]">
                {card.title}
              </span>
              <span className="block text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                {card.subtitle}
              </span>
            </button>
          ))}
        </div>

        {/* Suggested Questions */}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {SUGGESTED_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSend(q)}
              className="px-3 py-1.5 rounded-full text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)]/80 hover:bg-[var(--accent-soft)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/30 transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

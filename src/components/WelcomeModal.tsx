import React, { useState } from 'react';
import { OpenGptLogo } from './OpenGptLogo';
import { sanitizeDisplayName } from '../services/sanitizer';

interface WelcomeModalProps {
  open: boolean;
  onComplete: (displayName: string) => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ open, onComplete }) => {
  const [name, setName] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete(sanitizeDisplayName(name));
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-heading"
    >
      <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-lg)] p-7 sm:p-8 animate-scale-in text-center">
        <div className="flex justify-center mb-5">
          <OpenGptLogo size={62} active />
        </div>

        <h1
          id="welcome-heading"
          className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]"
        >
          Welcome to Open <span className="text-[var(--accent)]">GPT</span>
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
          A public, private AI assistant that runs directly in your browser. No account, no email, no password — ever.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 text-left">
          <label
            htmlFor="welcome-name-input"
            className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2"
          >
            What would you like to be called?
          </label>
          <input
            id="welcome-name-input"
            type="text"
            autoFocus
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your first name or nickname (optional)"
            className="w-full px-4 py-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-soft)] outline-none transition"
          />

          <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)] transition-all active:scale-[0.98] cursor-pointer"
            >
              Continue
              <i className="bx bx-right-arrow-alt text-lg" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onComplete('')}
            className="w-full mt-2.5 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            Skip for now
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-center gap-4 text-[11px] text-[var(--text-muted)]">
          <span className="inline-flex items-center gap-1">
            <i className="bx bx-shield-quarter text-sm text-[var(--accent)]" aria-hidden="true" />
            Encrypted locally
          </span>
          <span className="inline-flex items-center gap-1">
            <i className="bx bx-chip text-sm text-[var(--accent)]" aria-hidden="true" />
            Runs on WebGPU / WASM
          </span>
        </div>
      </div>
    </div>
  );
};

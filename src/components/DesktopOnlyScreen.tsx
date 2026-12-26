import React, { useState } from 'react';
import { WEBSITE_URL } from '../config/models';
import { OpenGptLogo } from './OpenGptLogo';

/**
 * Shown on mobile/handheld devices because Open GPT's in-browser AI model
 * is currently supported on desktop and laptop computers only.
 */
export const DesktopOnlyScreen: React.FC = () => {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(WEBSITE_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked fallback
    }
  };

  const handleShareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Open GPT — Open Lite AI',
          text: 'Open GPT is currently available on desktop computers. Open this link on your PC or laptop:',
          url: WEBSITE_URL,
        });
        return;
      } catch {
        // fallback to copy
      }
    }
    await handleCopyLink();
  };

  return (
    <main className="min-h-[100dvh] w-full ambient-canvas flex flex-col items-center justify-center px-5 py-10 text-center">
      <div className="w-full max-w-sm rounded-3xl glass-panel shadow-[var(--shadow-lg)] p-7 animate-scale-in">
        <div className="flex justify-center mb-5">
          <OpenGptLogo size={64} />
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--accent-soft)] text-[var(--accent)] mb-3">
          <i className="bx bx-desktop text-sm" aria-hidden="true" />
          Desktop Only
        </span>

        <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--text-primary)] leading-snug">
          Currently Not Available on Mobile
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          <strong>Open GPT</strong> runs the <strong>Open Lite</strong> AI model directly inside your browser and is currently available on <strong>desktop computers only</strong>.
        </p>

        <div className="mt-5 p-3.5 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-left text-xs text-[var(--text-secondary)] space-y-2">
          <p className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
            <i className="bx bx-laptop text-base text-[var(--accent)]" aria-hidden="true" />
            How to use Open GPT
          </p>
          <p className="leading-relaxed">
            Open <span className="font-mono font-semibold text-[var(--accent)]">ai.qezvo.in</span> on a desktop or laptop browser (Chrome, Edge, Safari, or Firefox).
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleCopyLink}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] shadow-[var(--shadow-sm)] transition-colors cursor-pointer"
          >
            <i className={`bx ${copied ? 'bx-check' : 'bx-copy'} text-lg`} aria-hidden="true" />
            {copied ? 'Link Copied!' : 'Copy Desktop Link'}
          </button>

          <button
            type="button"
            onClick={handleShareLink}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--bg-muted)] hover:bg-[var(--border-strong)] text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <i className="bx bx-share-alt text-base" aria-hidden="true" />
            Send Link to My Computer
          </button>
        </div>

        <p className="mt-5 text-[11px] text-[var(--text-muted)]">
          No login required · Free &amp; encrypted locally
        </p>
      </div>
    </main>
  );
};

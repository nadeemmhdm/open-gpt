import React from 'react';
import { buildLinkPreview } from '../services/linkDirectory';

interface LinkPreviewListProps {
  urls: string[];
  align?: 'left' | 'right';
}

/**
 * Zero-tracking, CSP-safe interactive link preview card.
 * Never loads third-party images or external trackers (preserves strict img-src CSP).
 */
export const LinkPreviewList: React.FC<LinkPreviewListProps> = ({ urls, align = 'left' }) => {
  const previews = urls
    .map((u) => buildLinkPreview(u))
    .filter((p): p is NonNullable<typeof p> => p !== null);

  if (previews.length === 0) return null;

  return (
    <div
      className={`mt-2.5 flex flex-col gap-2 ${
        align === 'right' ? 'items-end w-full' : 'items-start'
      }`}
    >
      {previews.map((meta) => (
        <a
          key={meta.url}
          href={meta.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="group/card w-full max-w-sm flex items-center gap-3 p-3 rounded-2xl bg-[var(--bg-surface)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/45 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] transition-all text-left"
        >
          <span className="w-10 h-10 rounded-xl shrink-0 inline-flex items-center justify-center bg-[var(--accent-soft)] text-[var(--accent)] transition-transform group-hover/card:scale-105">
            <i className={`bx ${meta.icon} text-xl`} aria-hidden="true" />
          </span>

          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="font-display text-xs font-bold text-[var(--text-primary)] truncate">
                {meta.title}
              </span>
              {meta.verified && (
                <i
                  className="bx bxs-badge-check text-sm text-[var(--accent)] shrink-0"
                  title="Verified official link"
                  aria-label="Verified official link"
                />
              )}
            </span>
            <span className="block text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
              {meta.description}
            </span>
            <span className="flex items-center gap-1 mt-1 text-[10px] font-mono">
              <i
                className={`bx ${
                  meta.isHttps ? 'bx-lock-alt text-emerald-500' : 'bx-error text-amber-500'
                } text-xs shrink-0`}
                aria-hidden="true"
              />
              <span className={meta.isHttps ? 'text-[var(--text-muted)]' : 'text-[var(--warning)]'}>
                {meta.isHttps ? meta.hostname : `Insecure HTTP · ${meta.hostname}`}
              </span>
            </span>
          </span>

          <i
            className="bx bx-link-external text-base text-[var(--text-muted)] group-hover/card:text-[var(--accent)] shrink-0 transition-colors"
            aria-hidden="true"
          />
        </a>
      ))}
    </div>
  );
};

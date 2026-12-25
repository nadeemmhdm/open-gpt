import React, { useEffect, useMemo, useState } from 'react';
import type { KnowledgeEntry } from '../types';
import {
  buildGitHubContributionUrl,
  deleteLocalKnowledgeEntry,
  detectDuplicateKnowledge,
  getAllKnowledgeEntries,
  isEntryExpired,
  saveToLocalKnowledge,
} from '../services/knowledgeBase';
import { sanitizeUrl } from '../services/sanitizer';

interface KnowledgeModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

export const KnowledgeModal: React.FC<KnowledgeModalProps> = ({ open, onClose, onNotify }) => {
  const [tab, setTab] = useState<'browse' | 'contribute'>('browse');
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);

  // Contribution form
  const [question, setQuestion] = useState('');
  const [alternativesText, setAlternativesText] = useState('');
  const [answer, setAnswer] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

  const refresh = async () => {
    setLoading(true);
    try {
      const list = await getAllKnowledgeEntries();
      setEntries(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) refresh();
  }, [open]);

  useEffect(() => {
    if (!open || tab !== 'contribute' || question.trim().length < 6) {
      setDuplicateWarning(null);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      const dup = await detectDuplicateKnowledge(question);
      if (active) {
        setDuplicateWarning(
          dup
            ? `Similar entry already exists (${Math.round(dup.score * 100)}% match): "${dup.entry.question}"`
            : null
        );
      }
    }, 300);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [question, open, tab]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.question.toLowerCase().includes(q) ||
        e.answer.toLowerCase().includes(q) ||
        e.alternatives.some((a) => a.toLowerCase().includes(q)) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [entries, query]);

  if (!open) return null;

  const parseAlts = () =>
    alternativesText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

  const parseTags = () =>
    tagsText
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

  const handleSaveLocal = async () => {
    if (!question.trim() || !answer.trim()) {
      onNotify('Please provide both a question and an answer.', 'warning');
      return;
    }
    if (sourceUrl.trim() && !sanitizeUrl(sourceUrl.trim())) {
      onNotify('Source URL must start with https:// or http://', 'warning');
      return;
    }
    try {
      const res = await saveToLocalKnowledge({
        question: question.trim(),
        answer: answer.trim(),
        alternatives: parseAlts(),
        sources: sourceUrl.trim()
          ? [{ title: 'Submitted source', url: sanitizeUrl(sourceUrl.trim())! }]
          : [],
        tags: parseTags(),
        origin: 'local-pending',
        expiresInDays: 180,
      });
      onNotify(
        res.updatedDuplicate
          ? 'Updated existing similar local entry.'
          : 'Saved locally (encrypted). You can also submit it for public review.',
        'success'
      );
      await refresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save entry.', 'error');
    }
  };

  const handleSubmitGitHub = () => {
    if (!question.trim() || !answer.trim()) {
      onNotify('Please provide both a question and an answer first.', 'warning');
      return;
    }
    const url = buildGitHubContributionUrl({
      question: question.trim(),
      alternatives: parseAlts(),
      answer: answer.trim(),
      sourceUrl: sourceUrl.trim() || undefined,
      tags: parseTags(),
    });
    window.open(url, '_blank', 'noopener,noreferrer');
    onNotify('Opened pre-filled GitHub Issue for moderator review.', 'info');
  };

  const handleDownloadJson = () => {
    if (!question.trim() || !answer.trim()) {
      onNotify('Please fill out question and answer before downloading.', 'warning');
      return;
    }
    const payload = {
      id: `contrib-${Date.now().toString(36)}`,
      question: question.trim(),
      alternatives: parseAlts(),
      answer: answer.trim(),
      sources:
        sourceUrl.trim() && sanitizeUrl(sourceUrl.trim())
          ? [{ title: 'Source', url: sanitizeUrl(sourceUrl.trim()) }]
          : [],
      tags: parseTags(),
      verified: false,
      updatedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'open-gpt-knowledge-entry.json';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Downloaded sanitized JSON entry for pull request.', 'success');
  };

  const handleDeleteLocal = async (id: string) => {
    await deleteLocalKnowledgeEntry(id);
    await refresh();
    onNotify('Removed local knowledge entry.', 'info');
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kb-heading"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)] overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 id="kb-heading" className="font-display text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
              <i className="bx bx-book-bookmark text-[var(--accent)]" aria-hidden="true" />
              Self-Growing Knowledge Base
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Verified shared entries + your encrypted local memory
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close knowledge base"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <i className="bx bx-x text-xl" aria-hidden="true" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-5 pt-3 pb-2 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'browse'
                ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            Browse ({entries.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('contribute')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'contribute'
                ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            + Contribute Knowledge
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto custom-scroll p-5">
          {tab === 'browse' ? (
            <>
              <div className="relative mb-4">
                <i className="bx bx-search absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search questions, answers, or tags..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              {loading ? (
                <div className="space-y-2.5">
                  <div className="h-20 rounded-2xl skeleton-bar" />
                  <div className="h-20 rounded-2xl skeleton-bar" />
                </div>
              ) : filtered.length === 0 ? (
                <p className="text-center py-8 text-sm text-[var(--text-muted)]">
                  No matching knowledge entries found.
                </p>
              ) : (
                <div className="space-y-3">
                  {filtered.map((entry) => {
                    const expired = isEntryExpired(entry);
                    return (
                      <div
                        key={entry.id}
                        className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                            {entry.question}
                          </h3>
                          {entry.origin !== 'shared' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteLocal(entry.id)}
                              title="Delete local entry"
                              className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer shrink-0"
                            >
                              <i className="bx bx-trash text-base" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              entry.origin === 'shared'
                                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                            }`}
                          >
                            {entry.origin === 'shared'
                              ? 'Shared · Verified'
                              : entry.origin === 'local-pending'
                                ? 'Local · Pending review'
                                : 'Saved locally'}
                          </span>
                          {expired && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-[var(--warning)]">
                              Expired · Needs refresh
                            </span>
                          )}
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
                            {entry.language.toUpperCase()}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-[var(--text-secondary)] whitespace-pre-wrap line-clamp-4 leading-relaxed">
                          {entry.answer.replace(/[*`#]/g, '')}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent)]/20 text-xs text-[var(--text-secondary)] leading-relaxed">
                <strong className="text-[var(--text-primary)]">Secure Contribution Workflow:</strong>{' '}
                Because Open GPT runs on static GitHub Pages without exposing write tokens, submissions cannot modify the live repository automatically. Save entries locally for instant reuse, or open a pre-filled <strong>GitHub Issue</strong> for maintainer review and moderation before merging into the public knowledge file.
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Question *
                </label>
                <input
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  maxLength={300}
                  placeholder="e.g., What is the difference between HTTP and HTTPS?"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
                {duplicateWarning && (
                  <p className="mt-1.5 text-[11px] text-[var(--warning)] flex items-center gap-1">
                    <i className="bx bx-error text-sm" aria-hidden="true" />
                    {duplicateWarning}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Alternative question phrasings (one per line)
                </label>
                <textarea
                  rows={2}
                  value={alternativesText}
                  onChange={(e) => setAlternativesText(e.target.value)}
                  placeholder={'http vs https\nwhy is https safer than http'}
                  className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Accurate Answer (Markdown supported) *
                </label>
                <textarea
                  rows={4}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  maxLength={4000}
                  placeholder="Write a clear, verified, concise explanation..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Verification Source URL (recommended)
                  </label>
                  <input
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://developer.mozilla.org/..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Tags (comma separated)
                  </label>
                  <input
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="security, web, networking"
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleSaveLocal}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] transition-colors cursor-pointer"
                >
                  <i className="bx bx-save text-base" aria-hidden="true" />
                  Save Locally
                </button>
                <button
                  type="button"
                  onClick={handleSubmitGitHub}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--bg-muted)] hover:bg-[var(--border-strong)] text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <i className="bx bxl-github text-base" aria-hidden="true" />
                  Submit for Public Review
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  <i className="bx bx-download text-base" aria-hidden="true" />
                  Download JSON
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

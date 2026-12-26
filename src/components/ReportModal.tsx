import React, { useEffect, useState } from 'react';
import type { ChatMessage } from '../types';
import { buildGitHubReportUrl, generateId } from '../services/sanitizer';
import { saveReports, loadReports } from '../services/storage';

interface ReportModalProps {
  message: ChatMessage | null;
  question: string;
  onClose: () => void;
  onNotify: (msg: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
}

const REASONS = [
  'Factually incorrect',
  'Calculation or logic error',
  'Code bug or outdated snippet',
  'Language / translation issue',
  'Outdated information',
  'Other',
];

export const ReportModal: React.FC<ReportModalProps> = ({
  message,
  question,
  onClose,
  onNotify,
}) => {
  const [reason, setReason] = useState(REASONS[0]);
  const [correction, setCorrection] = useState('');

  useEffect(() => {
    if (!message) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [message, onClose]);

  if (!message) return null;

  const handleSave = async () => {
    const existing = await loadReports();
    const next = [
      {
        id: generateId('rep'),
        messageId: message.id,
        question,
        answer: message.content.slice(0, 1500),
        reason,
        correction: correction.trim(),
        createdAt: new Date().toISOString(),
      },
      ...existing,
    ].slice(0, 50);
    await saveReports(next);
    onNotify('Feedback saved locally (encrypted). Thank you!', 'success');
    setCorrection('');
    onClose();
  };

  const handleOpenIssue = () => {
    const url = buildGitHubReportUrl({
      question,
      answer: message.content,
      reason,
      correction,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
    onNotify('Opened GitHub Issue form to report this response.', 'info');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-heading"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)] p-6 animate-scale-in">
        <div className="flex items-center justify-between mb-3">
          <h2 id="report-heading" className="font-display text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            <i className="bx bx-flag text-[var(--force)]" aria-hidden="true" />
            Report Incorrect Answer
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <i className="bx bx-x text-xl" aria-hidden="true" />
          </button>
        </div>

        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
          Issue type
        </label>
        <select
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] mb-3 outline-none focus:border-[var(--accent)]"
        >
          {REASONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>

        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
          Suggested correction (optional)
        </label>
        <textarea
          rows={3}
          value={correction}
          onChange={(e) => setCorrection(e.target.value)}
          placeholder="What should the right answer or detail be?"
          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] mb-4 outline-none focus:border-[var(--accent)]"
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            Save Feedback
          </button>
          <button
            type="button"
            onClick={handleOpenIssue}
            className="flex-1 inline-flex items-center justify-center gap-1 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-muted)] text-[var(--text-primary)] hover:bg-[var(--border-strong)] cursor-pointer"
          >
            <i className="bx bxl-github text-sm" aria-hidden="true" />
            Report on GitHub
          </button>
        </div>
      </div>
    </div>
  );
};

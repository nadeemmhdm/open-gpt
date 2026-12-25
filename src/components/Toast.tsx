import React from 'react';

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

interface ToastProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const ICON_MAP: Record<ToastItem['type'], string> = {
  info: 'bx-info-circle',
  success: 'bx-check-circle',
  warning: 'bx-error',
  error: 'bx-x-circle',
};

const COLOR_MAP: Record<ToastItem['type'], string> = {
  info: 'var(--accent)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  error: 'var(--danger)',
};

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div
      className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-[90vw] sm:max-w-sm pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto animate-fade-slide glass-panel flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm shadow-[var(--shadow-md)]"
        >
          <i
            className={`bx ${ICON_MAP[t.type]} text-lg shrink-0`}
            style={{ color: COLOR_MAP[t.type] }}
            aria-hidden="true"
          />
          <span className="text-[var(--text-primary)] leading-snug">{t.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss notification"
            className="ml-auto text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <i className="bx bx-x text-lg" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
};

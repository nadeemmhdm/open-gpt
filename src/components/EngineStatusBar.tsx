import React, { useEffect, useRef, useState } from 'react';
import type { EngineSnapshot } from '../services/aiEngine';
import { MODEL_CATALOG } from '../config/models';

interface EngineStatusBarProps {
  snapshot: EngineSnapshot;
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
  onLoadModel: (modelId: string) => void;
}

export const EngineStatusBar: React.FC<EngineStatusBarProps> = ({
  snapshot,
  selectedModelId,
  onSelectModel,
  onLoadModel,
}) => {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const currentModel = MODEL_CATALOG.find((m) => m.id === selectedModelId) ?? MODEL_CATALOG[0];

  const dotColor =
    snapshot.status === 'ready'
      ? 'bg-emerald-500'
      : snapshot.status === 'generating'
        ? 'bg-[var(--accent)] animate-pulse'
        : snapshot.status === 'loading'
          ? 'bg-amber-500 animate-pulse'
          : snapshot.status === 'error'
            ? 'bg-red-500'
            : 'bg-slate-400';

  const deviceBadge =
    snapshot.device === 'webgpu'
      ? 'WebGPU'
      : snapshot.device === 'wasm'
        ? 'WASM'
        : 'Browser AI';

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] border border-[var(--border-subtle)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-colors cursor-pointer"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Select Open Lite AI model"
      >
        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
        <span className="truncate max-w-[92px] sm:max-w-[140px]">{currentModel.shortName}</span>
        <span className="px-1.5 py-0.5 rounded-md text-[11px] sm:text-[11px] font-semibold uppercase tracking-wide bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
          {snapshot.status === 'loading'
            ? `${snapshot.overallProgress}%`
            : deviceBadge}
        </span>
        <i className={`bx bx-chevron-down text-sm text-[var(--text-muted)] transition-transform shrink-0 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)] p-2 z-50 animate-fade-slide"
        >
          <div className="px-2.5 py-2 border-b border-[var(--border-subtle)] mb-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-primary)]">
                In-Browser AI Engine
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                {deviceBadge}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
              {snapshot.statusMessage}
            </p>
            {snapshot.status === 'loading' && (
              <div className="mt-2 h-1.5 w-full rounded-full bg-[var(--bg-muted)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-300 rounded-full"
                  style={{ width: `${Math.max(4, snapshot.overallProgress)}%` }}
                />
              </div>
            )}
            {snapshot.error && (
              <p className="text-[11px] text-[var(--danger)] mt-1.5 leading-snug">
                {snapshot.error}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1">
            {MODEL_CATALOG.map((model) => {
              const isSelected = model.id === selectedModelId;
              const isLoaded = snapshot.modelId === model.id && snapshot.status === 'ready';
              return (
                <button
                  key={model.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSelectModel(model.id);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-xl transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] border border-[var(--accent)]/30'
                      : 'hover:bg-[var(--bg-muted)] border border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {model.name}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                      {isLoaded ? 'Loaded' : model.sizeLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                    {model.description}
                  </p>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {model.recommended && (
                      <span className="text-[11px] font-semibold uppercase px-1.5 py-0.5 rounded bg-[var(--accent)] text-[var(--text-on-accent)]">
                        Recommended
                      </span>
                    )}
                    {model.multilingual && (
                      <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[var(--text-secondary)]">
                        EN + മലയാളം
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {snapshot.status !== 'loading' &&
            snapshot.status !== 'generating' &&
            !(snapshot.status === 'ready' && snapshot.modelId === selectedModelId) && (
              <button
                type="button"
                onClick={() => {
                  onLoadModel(selectedModelId);
                  setOpen(false);
                }}
                className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-on-accent)] transition-colors cursor-pointer"
              >
                <i className="bx bx-download text-sm" aria-hidden="true" />
                Preload {currentModel.shortName}
              </button>
            )}
        </div>
      )}
    </div>
  );
};

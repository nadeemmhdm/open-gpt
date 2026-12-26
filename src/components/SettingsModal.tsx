import React, { useEffect, useState } from 'react';
import type { ThemeMode, UserPreferences } from '../types';
import { MODEL_CATALOG, REPO_URL } from '../config/models';
import {
  getModelCacheSummary,
  getStorageSecurityStatus,
} from '../services/storage';
import {
  getAvailableVoices,
  getVoiceTestSample,
  isSpeechSupported,
  speakText,
  stopSpeaking,
} from '../services/speech';
import { sanitizeDisplayName } from '../services/sanitizer';

interface SettingsModalProps {
  open: boolean;
  initialTab: 'general' | 'privacy' | 'security' | 'about';
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onExportData: () => void;
  onClearAllData: (clearModelCache: boolean) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  initialTab,
  preferences,
  onUpdatePreferences,
  onExportData,
  onClearAllData,
  onClose,
}) => {
  const [tab, setTab] = useState(initialTab);
  const [nameInput, setNameInput] = useState(preferences.displayName);
  const [alsoClearCache, setAlsoClearCache] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [secStatus, setSecStatus] = useState<{
    encrypted: boolean;
    algorithm: string;
    keyExtractable: boolean;
    description: string;
  } | null>(null);
  const [cacheCount, setCacheCount] = useState(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testingVoice, setTestingVoice] = useState(false);

  useEffect(() => {
    if (!open || !isSpeechSupported()) return;
    const loadVoices = () => setVoices(getAvailableVoices());
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      stopSpeaking();
      setTestingVoice(false);
    };
  }, [open]);

  const handleToggleVoiceTest = () => {
    if (testingVoice) {
      stopSpeaking();
      setTestingVoice(false);
      return;
    }
    const sample = getVoiceTestSample(preferences.speechVoiceURI);
    setTestingVoice(true);
    const started = speakText(sample, {
      voiceURI: preferences.speechVoiceURI,
      rate: preferences.speechRate,
      pitch: preferences.speechPitch,
      onEnd: () => setTestingVoice(false),
    });
    if (!started) setTestingVoice(false);
  };

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setNameInput(preferences.displayName);
      setConfirmWipe(false);
      getStorageSecurityStatus().then(setSecStatus);
      getModelCacheSummary().then((res) => setCacheCount(res.count));
    }
  }, [open, initialTab, preferences.displayName]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const tabs: Array<{ id: typeof tab; label: string; icon: string }> = [
    { id: 'general', label: 'General', icon: 'bx-slider' },
    { id: 'privacy', label: 'Privacy & Data', icon: 'bx-lock-alt' },
    { id: 'security', label: 'Security', icon: 'bx-shield-quarter' },
    { id: 'about', label: 'About', icon: 'bx-info-circle' },
  ];

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5 bg-black/45 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-heading"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)] overflow-hidden animate-scale-in">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <h2 id="settings-heading" className="font-display text-lg font-bold text-[var(--text-primary)]">
            Settings & Privacy
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <i className="bx bx-x text-xl" aria-hidden="true" />
          </button>
        </div>

        <div className="flex gap-1 overflow-x-auto px-4 pt-3 pb-2 border-b border-[var(--border-subtle)]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id
                  ? 'bg-[var(--accent)] text-[var(--text-on-accent)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
              }`}
            >
              <i className={`bx ${t.icon} text-sm`} aria-hidden="true" />
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-5 text-sm">
          {tab === 'general' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Display Name (stored locally only)
                </label>
                <div className="flex gap-2">
                  <input
                    value={nameInput}
                    maxLength={40}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="What should I call you?"
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({ displayName: sanitizeDisplayName(nameInput) })
                    }
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)] cursor-pointer"
                  >
                    Save
                  </button>
                  {preferences.displayName && (
                    <button
                      type="button"
                      onClick={() => {
                        setNameInput('');
                        onUpdatePreferences({ displayName: '' });
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-medium bg-[var(--bg-muted)] text-[var(--text-secondary)] hover:text-[var(--danger)] cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2">
                  Appearance
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdatePreferences({ theme: mode })}
                      className={`py-2.5 rounded-xl text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                        preferences.theme === mode
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent)]'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
                      }`}
                    >
                      <i
                        className={`bx ${
                          mode === 'light'
                            ? 'bx-sun'
                            : mode === 'dark'
                              ? 'bx-moon'
                              : 'bx-desktop'
                        } mr-1 text-sm`}
                        aria-hidden="true"
                      />
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Default Open-Weight AI Model
                </label>
                <select
                  value={preferences.modelId}
                  onChange={(e) => onUpdatePreferences({ modelId: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                >
                  {MODEL_CATALOG.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.sizeLabel}){m.recommended ? ' — Recommended' : ''}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Runs in stable 4-bit quantized (q4) precision to prevent GPU shader corruption and speed up answers.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex justify-between text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    <span>Creativity (Temperature)</span>
                    <span className="font-mono text-[var(--accent)]">
                      {preferences.temperature.toFixed(1)}
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.1"
                    value={preferences.temperature}
                    onChange={(e) =>
                      onUpdatePreferences({ temperature: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
                <div>
                  <label className="flex justify-between text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    <span>Max Response Tokens</span>
                    <span className="font-mono text-[var(--accent)]">
                      {preferences.maxTokens}
                    </span>
                  </label>
                  <input
                    type="range"
                    min="128"
                    max="1024"
                    step="64"
                    value={preferences.maxTokens}
                    onChange={(e) =>
                      onUpdatePreferences({ maxTokens: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--accent)]"
                  />
                </div>
              </div>

              {/* Text-to-Speech Voice Settings & Live Test */}
              {isSpeechSupported() && (
                <div className="p-4 rounded-2xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                        <i className="bx bx-volume-full text-base text-[var(--accent)]" aria-hidden="true" />
                        Text-to-Speech Voice
                      </h3>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Choose a voice, tune speed &amp; pitch, or test live.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleVoiceTest}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                        testingVoice
                          ? 'bg-[var(--force)] text-white hover:bg-[var(--force-hover)]'
                          : 'bg-[var(--accent)] text-[var(--text-on-accent)] hover:bg-[var(--accent-hover)]'
                      }`}
                    >
                      <i
                        className={`bx ${testingVoice ? 'bx-stop-circle' : 'bx-play-circle'} text-sm`}
                        aria-hidden="true"
                      />
                      {testingVoice ? 'Stop' : 'Test Voice'}
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="tts-voice-select"
                      className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
                    >
                      Voice
                    </label>
                    <select
                      id="tts-voice-select"
                      value={preferences.speechVoiceURI}
                      onChange={(e) => {
                        if (testingVoice) {
                          stopSpeaking();
                          setTestingVoice(false);
                        }
                        onUpdatePreferences({ speechVoiceURI: e.target.value });
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-strong)] text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                    >
                      <option value="">Auto (Best English / Malayalam voice)</option>
                      {voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="flex justify-between text-xs font-semibold text-[var(--text-secondary)] mb-1">
                        <span>Speed</span>
                        <span className="font-mono text-[var(--accent)]">
                          {preferences.speechRate.toFixed(1)}×
                        </span>
                      </label>
                      <input
                        type="range"
                        min="0.7"
                        max="1.5"
                        step="0.1"
                        value={preferences.speechRate}
                        onChange={(e) =>
                          onUpdatePreferences({ speechRate: Number(e.target.value) })
                        }
                        className="w-full accent-[var(--accent)]"
                      />
                    </div>
                    <div>
                      <label className="flex justify-between text-xs font-semibold text-[var(--text-secondary)] mb-1">
                        <span>Pitch</span>
                        <span className="font-mono text-[var(--accent)]">
                          {preferences.speechPitch.toFixed(1)}
                        </span>
                      </label>
                      <input
                        type="range"
                        min="0.7"
                        max="1.3"
                        step="0.1"
                        value={preferences.speechPitch}
                        onChange={(e) =>
                          onUpdatePreferences({ speechPitch: Number(e.target.value) })
                        }
                        className="w-full accent-[var(--accent)]"
                      />
                    </div>
                  </div>

                  <label className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)] cursor-pointer">
                    <span>
                      <span className="block text-xs font-semibold text-[var(--text-primary)]">
                        Auto-speak AI responses
                      </span>
                      <span className="block text-[11px] text-[var(--text-muted)]">
                        Automatically reads each AI answer aloud as soon as generation finishes.
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={preferences.autoSpeak}
                      onChange={(e) =>
                        onUpdatePreferences({ autoSpeak: e.target.checked })
                      }
                      className="w-4 h-4 accent-[var(--accent)] shrink-0"
                    />
                  </label>
                </div>
              )}
            </>
          )}

          {tab === 'privacy' && (
            <>
              <div className="p-4 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent)]/25 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
                  <i className="bx bx-lock-alt text-base text-[var(--accent)]" aria-hidden="true" />
                  Storage Encryption:{' '}
                  <span className="text-[var(--accent)]">
                    {secStatus?.encrypted ? secStatus.algorithm : 'Unavailable'}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {secStatus?.description}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Cached AI model files in browser Cache API: <strong>{cacheCount}</strong> entries.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Privacy Policy Summary
                </h3>
                <ul className="space-y-1.5 text-xs text-[var(--text-secondary)] list-disc pl-4 leading-relaxed">
                  <li>No user account, email, password, phone number, or tracking cookies.</li>
                  <li>Your prompts and chats never pass through an Open GPT backend server.</li>
                  <li>When Live Web Search is enabled, only the cleaned search query is sent directly from your browser to public CORS-enabled sources (Wikipedia, Open-Meteo, or DuckDuckGo Instant Answer).</li>
                  <li>Model weights download directly from Hugging Face into your browser cache.</li>
                </ul>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={onExportData}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-muted)] hover:bg-[var(--border-strong)] text-[var(--text-primary)] cursor-pointer"
                >
                  <i className="bx bx-export text-base" aria-hidden="true" />
                  Export Local Chats
                </button>
              </div>

              <div className="p-4 rounded-2xl border border-[var(--danger)]/25 bg-red-500/5 space-y-2.5">
                <h3 className="text-xs font-bold text-[var(--danger)]">Danger Zone</h3>
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alsoClearCache}
                    onChange={(e) => setAlsoClearCache(e.target.checked)}
                    className="accent-[var(--danger)]"
                  />
                  Also delete cached AI model downloads (requires re-downloading later)
                </label>

                {!confirmWipe ? (
                  <button
                    type="button"
                    onClick={() => setConfirmWipe(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--danger)] text-white cursor-pointer"
                  >
                    <i className="bx bx-trash text-base" aria-hidden="true" />
                    Clear All Local Data
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearAllData(alsoClearCache);
                        onClose();
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--danger)] text-white cursor-pointer"
                    >
                      Confirm Permanent Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmWipe(false)}
                      className="px-3 py-2 rounded-xl text-xs font-medium bg-[var(--bg-muted)] text-[var(--text-primary)] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'security' && (
            <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
              <p>
                Open GPT follows strict static-site security practices tailored for GitHub Pages hosting:
              </p>
              <ul className="space-y-1.5 list-disc pl-4">
                <li><strong>HTTPS enforced:</strong> GitHub Pages serves all traffic over TLS.</li>
                <li><strong>Content Security Policy (CSP):</strong> Restricts scripts, frames, forms, and network origins via meta policy.</li>
                <li><strong>XSS Protection:</strong> All AI responses and Markdown pass through <code>rehype-sanitize</code> and DOMPurify before rendering.</li>
                <li><strong>Safe external links:</strong> Only <code>http:</code> and <code>https:</code> URLs render, always with <code>rel="noopener noreferrer"</code>.</li>
                <li><strong>Zero secret credentials:</strong> No API keys, OAuth tokens, or repository write keys exist anywhere in client code.</li>
              </ul>
              <div className="pt-2 flex flex-wrap gap-3">
                <a
                  href="./.well-known/security.txt"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] font-semibold underline underline-offset-2"
                >
                  View security.txt
                </a>
                <a
                  href={`${REPO_URL}/blob/main/SECURITY.md`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--accent)] font-semibold underline underline-offset-2"
                >
                  SECURITY.md
                </a>
              </div>
            </div>
          )}

          {tab === 'about' && (
            <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
              <p className="text-sm font-display font-bold text-[var(--text-primary)]">
                Open GPT v1.1
              </p>
              <p>
                A fast, public, zero-backend conversational AI assistant running real open-weight language models directly inside your web browser using Transformers.js v4, WebGPU, and WebAssembly.
              </p>
              <p>
                Built with React, TypeScript, Vite, Tailwind CSS, math.js, KaTeX, Boxicons, and Hugging Face open-weight ONNX models (Qwen 2.5 &amp; SmolLM2).
              </p>
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-muted)] hover:bg-[var(--accent-soft)] text-[var(--text-primary)] font-semibold transition-colors"
              >
                <i className="bx bxl-github text-base" aria-hidden="true" />
                View Source on GitHub
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

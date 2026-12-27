import { useModalFocus } from './hooks/useModalFocus';
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ChatMessage,
  Conversation,
  ProcessingPhase,
  QueueItem,
  ResponseStyleId,
  UserPreferences,
} from './types';
import {
  DEFAULT_PREFERENCES,
  clearAllLocalData,
  loadConversations,
  loadPreferences,
  saveConversations,
  savePreferences,
} from './services/storage';
import { aiEngine, type EngineSnapshot } from './services/aiEngine';
import { speakText, stopSpeaking } from './services/speech';
import {
  MAX_PROMPT_LENGTH,
  MAX_QUEUE_SIZE,
  generateId,
  sanitizeDisplayName,
} from './services/sanitizer';
import { WEBSITE_URL } from './config/models';
import { DesktopOnlyScreen } from './components/DesktopOnlyScreen';
import { useResolvedTheme } from './hooks/useTheme';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { MessageBubble } from './components/MessageBubble';
import { Composer } from './components/Composer';
import { EngineStatusBar } from './components/EngineStatusBar';
import { WelcomeModal } from './components/WelcomeModal';
import { ToastContainer, type ToastItem } from './components/Toast';
import { OpenGptLogo } from './components/OpenGptLogo';

const LazySettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const LazyReportModal = lazy(() =>
  import('./components/ReportModal').then((m) => ({ default: m.ReportModal }))
);
const LazyCommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);

function createConversationTitle(prompt: string): string {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New conversation';
  return clean.length > 46 ? `${clean.slice(0, 46)}…` : clean;
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUa = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
  const narrowTouch = window.innerWidth <= 768 && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  return mobileUa || narrowTouch;
}

export const App: React.FC = () => {
  useModalFocus();
  const [isMobileDevice, setIsMobileDevice] = useState<boolean>(() => detectMobileDevice());
  const [hydrated, setHydrated] = useState(false);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [composerValue, setComposerValue] = useState('');
  const [activeStyle, setActiveStyle] = useState<ResponseStyleId>('balanced');

  const [isGenerating, setIsGenerating] = useState(false);
  const [processingPhase, setProcessingPhase] = useState<ProcessingPhase>('idle');
  const [statusText, setStatusText] = useState('');
  const [queue, setQueue] = useState<QueueItem[]>([]);

  const [engineSnapshot, setEngineSnapshot] = useState<EngineSnapshot>(() =>
    aiEngine.getSnapshot()
  );

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'privacy' | 'security' | 'about'>(
    'general'
  );
  const [reportTarget, setReportTarget] = useState<{
    message: ChatMessage;
    question: string;
  } | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const cancelTokenRef = useRef<{ cancelled: boolean; runId: string }>({
    cancelled: false,
    runId: '',
  });
  const activeRunConvRef = useRef<string | null>(null);
  const activeAssistantMsgRef = useRef<string | null>(null);
  const queueRef = useRef<QueueItem[]>([]);
  const conversationsRef = useRef<Conversation[]>([]);
  const preferencesRef = useRef<UserPreferences>(DEFAULT_PREFERENCES);
  const endOfChatRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const hydratedRef = useRef(false);

  queueRef.current = queue;
  conversationsRef.current = conversations;
  preferencesRef.current = preferences;
  hydratedRef.current = hydrated;

  const resolvedTheme = useResolvedTheme(preferences.theme);

  const notify = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3400);
    },
    []
  );

  useEffect(() => {
    const onResize = () => setIsMobileDevice(detectMobileDevice());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (isMobileDevice) return;
    const unsub = aiEngine.subscribe(setEngineSnapshot);
    aiEngine.detectDevice().catch(() => {});
    return unsub;
  }, [isMobileDevice]);

  // Load encrypted preferences & auto-prune chats older than 30 days
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [loadedPrefs, convResult] = await Promise.all([
          loadPreferences(),
          loadConversations(),
        ]);
        if (!mounted) return;
        setPreferences(loadedPrefs);
        setActiveStyle(loadedPrefs.defaultStyle);
        setConversations(convResult.conversations);
        if (convResult.removedCount > 0) {
          notify(
            `Auto-deleted ${convResult.removedCount} chat${
              convResult.removedCount === 1 ? '' : 's'
            } older than 30 days.`,
            'info'
          );
        }
      } catch {
        // continue with fresh defaults
      } finally {
        if (mounted) setHydrated(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [notify]);

  useEffect(() => {
    if (!hydrated) return;
    savePreferences(preferences).catch(() => {});
  }, [preferences, hydrated]);

  // Debounced save during streaming + immediate flush on unload so history is never lost
  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      saveConversations(conversations).catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [conversations, hydrated]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (hydratedRef.current) {
        saveConversations(conversationsRef.current).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? null,
    [conversations, activeConvId]
  );

  // Scroll smoothly when switching conversations or adding messages
  useEffect(() => {
    if (!activeConvId) return;
    shouldAutoScrollRef.current = true;
    const raf = requestAnimationFrame(() => {
      endOfChatRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
    });
    return () => cancelAnimationFrame(raf);
  }, [activeConvId]);

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      endOfChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeConversation?.messages.length, activeConversation?.messages.at(-1)?.content]);

  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distance < 140;
    setShowScrollBottom(distance > 220);
  };

  const scrollToLatest = () => {
    shouldAutoScrollRef.current = true;
    setShowScrollBottom(false);
    endOfChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  };

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
      if (patch.displayName !== undefined && patch.displayName !== preferences.displayName) {
        notify(
          patch.displayName
            ? `Display name updated to "${patch.displayName}".`
            : 'Display name cleared.',
          'success'
        );
      }
    },
    [notify, preferences.displayName]
  );

  const patchAssistantMessage = useCallback(
    (convId: string, msgId: string, patch: Partial<ChatMessage>) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            updatedAt: Date.now(),
            messages: c.messages.map((m) => (m.id === msgId ? { ...m, ...patch } : m)),
          };
        })
      );
    },
    []
  );

  const stopActiveGeneration = useCallback(() => {
    cancelTokenRef.current.cancelled = true;
    aiEngine.interrupt();
    const convId = activeRunConvRef.current;
    const msgId = activeAssistantMsgRef.current;
    if (convId && msgId) {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== convId) return c;
          return {
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId && m.status === 'streaming'
                ? {
                    ...m,
                    status: 'stopped',
                    content:
                      m.content.trim().length > 0
                        ? m.content
                        : '_Generation was stopped before any text was produced._',
                  }
                : m
            ),
          };
        })
      );
    }
    setIsGenerating(false);
    setProcessingPhase('idle');
    setStatusText('');
  }, []);

  /**
   * Core generation runner.
   * Supports:
   *  - normal send / continuing an existing conversation
   *  - in-place Regenerate / Retry (`replaceMessageId`)
   *  - in-place Edit & Resend (`editUserMessageId` — deletes that turn's AI reply & regenerates right there!)
   */
  const executePrompt = useCallback(
    async (opts: {
      prompt: string;
      style: ResponseStyleId;
      webSearch: boolean;
      targetConvId?: string | null;
      skipUserMessage?: boolean;
      replaceMessageId?: string;
      editUserMessageId?: string;
      historyOverride?: ChatMessage[];
      forceWebSearch?: boolean;
      drainQueueAfter?: boolean;
    }) => {
      const cleanPrompt = opts.prompt.trim().slice(0, MAX_PROMPT_LENGTH);
      if (!cleanPrompt) return;

      const runId = generateId('run');
      cancelTokenRef.current = { cancelled: false, runId };
      if (!opts.replaceMessageId && !opts.editUserMessageId) {
        shouldAutoScrollRef.current = true;
      }

      let convId = opts.targetConvId ?? activeConvId;
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: opts.editUserMessageId ?? generateId('msg-u'),
        role: 'user',
        content: cleanPrompt,
        timestamp: now,
        status: 'complete',
      };
      const assistantMsg: ChatMessage = {
        id: generateId('msg-a'),
        role: 'assistant',
        content: '',
        timestamp: now + 1,
        status: 'streaming',
        style: opts.style,
        promptForRetry: cleanPrompt,
      };

      let historyForModel: ChatMessage[] = opts.historyOverride ?? [];

      if (!convId) {
        convId = generateId('conv');
        const newConv: Conversation = {
          id: convId,
          title: createConversationTitle(cleanPrompt),
          createdAt: now,
          updatedAt: now,
          messages: opts.skipUserMessage ? [assistantMsg] : [userMsg, assistantMsg],
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveConvId(convId);
      } else {
        const existing = conversationsRef.current.find((c) => c.id === convId);
        if (!opts.historyOverride) {
          historyForModel = existing?.messages ?? [];
        }
        setConversations((prev) =>
          prev
            .map((c) => {
              if (c.id !== convId) return c;

              // EDIT USER MESSAGE & RESEND:
              // Replace edited user prompt in-place, DELETE its old AI reply,
              // and stream the new AI reply directly in the EXACT same position!
              if (opts.editUserMessageId) {
                const userIdx = c.messages.findIndex((m) => m.id === opts.editUserMessageId);
                if (userIdx !== -1) {
                  const before = c.messages.slice(0, userIdx);
                  const hasNextAssistant = c.messages[userIdx + 1]?.role === 'assistant';
                  const after = c.messages.slice(hasNextAssistant ? userIdx + 2 : userIdx + 1);
                  const nextTitle = userIdx === 0 ? createConversationTitle(cleanPrompt) : c.title;
                  return {
                    ...c,
                    title: nextTitle,
                    updatedAt: now,
                    messages: [...before, userMsg, assistantMsg, ...after],
                  };
                }
              }

              // IN-PLACE REGENERATE / RETRY:
              if (opts.replaceMessageId) {
                const targetIdx = c.messages.findIndex((m) => m.id === opts.replaceMessageId);
                if (targetIdx !== -1) {
                  const replaced = [...c.messages];
                  replaced[targetIdx] = assistantMsg;
                  return {
                    ...c,
                    updatedAt: now,
                    messages: replaced,
                  };
                }
              }

              const nextTitle =
                c.messages.length === 0 ? createConversationTitle(cleanPrompt) : c.title;
              return {
                ...c,
                title: nextTitle,
                updatedAt: now,
                messages: opts.skipUserMessage
                  ? [...c.messages, assistantMsg]
                  : [...c.messages, userMsg, assistantMsg],
              };
            })
            .sort((a, b) => b.updatedAt - a.updatedAt)
        );
      }

      activeRunConvRef.current = convId;
      activeAssistantMsgRef.current = assistantMsg.id;
      setIsGenerating(true);
      setProcessingPhase('thinking');
      setStatusText('Preparing your response...');

      const prefs = preferencesRef.current;
      let stoppedByUser = false;

      try {
        const { runAssistantPipeline } = await import('./services/orchestrator');
        const res = await runAssistantPipeline(
          {
            prompt: cleanPrompt,
            history: historyForModel,
            modelId: prefs.modelId,
            style: opts.style,
            displayName: prefs.displayName,
            webSearchEnabled: opts.webSearch,
            temperature: prefs.temperature,
            maxTokens: prefs.maxTokens,
            forceWebSearch: opts.forceWebSearch,
            isCancelled: () =>
              cancelTokenRef.current.cancelled || cancelTokenRef.current.runId !== runId,
          },
          {
            onPhase: (phase, text) => {
              if (cancelTokenRef.current.runId !== runId) return;
              setProcessingPhase(phase);
              setStatusText(text);
            },
            onPartialUpdate: (content, meta) => {
              if (cancelTokenRef.current.runId !== runId) return;
              patchAssistantMessage(convId!, assistantMsg.id, {
                content,
                ...meta,
                status: 'streaming',
              });
            },
          }
        );

        stoppedByUser = res.stopped || cancelTokenRef.current.cancelled;

        if (cancelTokenRef.current.runId === runId) {
          const finalText =
            res.content.trim().length > 0
              ? res.content
              : stoppedByUser
                ? '_Generation was stopped before completion._'
                : 'I could not generate a complete answer for that request. Please try rephrasing.';

          patchAssistantMessage(convId, assistantMsg.id, {
            content: finalText,
            sourceType: res.sourceType,
            sources: res.sources,
            status: stoppedByUser ? 'stopped' : 'complete',
          });

          // Automatically read the finished AI answer aloud when Auto-Speak is enabled
          if (!stoppedByUser && preferencesRef.current.autoSpeak && res.content.trim().length > 0) {
            speakText(res.content, {
              voiceURI: preferencesRef.current.speechVoiceURI,
              rate: preferencesRef.current.speechRate,
              pitch: preferencesRef.current.speechPitch,
            });
          }
        }
      } catch (err) {
        if (cancelTokenRef.current.runId === runId && !cancelTokenRef.current.cancelled) {
          patchAssistantMessage(convId, assistantMsg.id, {
            status: 'error',
            errorMessage:
              err instanceof Error
                ? err.message
                : 'Failed to run Open Lite. Check your connection or choose a smaller model.',
          });
        }
      } finally {
        if (cancelTokenRef.current.runId === runId) {
          setIsGenerating(false);
          setProcessingPhase('idle');
          setStatusText('');

          // Immediate flush persist on finish
          setTimeout(() => {
            saveConversations(conversationsRef.current).catch(() => {});
          }, 40);

          if (opts.drainQueueAfter !== false && !stoppedByUser && queueRef.current.length > 0) {
            const [nextItem, ...rest] = queueRef.current;
            setQueue(rest);
            setTimeout(() => {
              executePrompt({
                prompt: nextItem.prompt,
                style: nextItem.style,
                webSearch: nextItem.webSearch,
                targetConvId: convId,
              });
            }, 120);
          }
        }
      }
    },
    [activeConvId, patchAssistantMessage]
  );

  const handleSend = useCallback(
    (overridePrompt?: string, overrideStyle?: ResponseStyleId) => {
      const text = (overridePrompt ?? composerValue).trim();
      if (!text || isGenerating) return;
      setComposerValue('');
      executePrompt({
        prompt: text,
        style: overrideStyle ?? activeStyle,
        webSearch: preferences.webSearchEnabled,
      });
    },
    [composerValue, isGenerating, executePrompt, activeStyle, preferences]
  );

  const handleQueue = useCallback(() => {
    const text = composerValue.trim().slice(0, MAX_PROMPT_LENGTH);
    if (!text) return;
    if (queueRef.current.length >= MAX_QUEUE_SIZE) {
      notify(`Queue limit reached (${MAX_QUEUE_SIZE} messages max).`, 'warning');
      return;
    }
    const isDup = queueRef.current.some(
      (q) => q.prompt.trim().toLowerCase() === text.toLowerCase()
    );
    if (isDup) {
      notify('That exact message is already queued.', 'warning');
      return;
    }
    const item: QueueItem = {
      id: generateId('q'),
      prompt: text,
      style: activeStyle,
      webSearch: preferences.webSearchEnabled,
      createdAt: Date.now(),
    };
    setQueue((prev) => [...prev, item]);
    setComposerValue('');
    notify('Message queued — edit, force send, or wait for auto-send.', 'info');
  }, [composerValue, activeStyle, preferences, notify]);

  const handleEditQueueItem = useCallback(
    (id: string, newPrompt: string) => {
      const clean = newPrompt.trim();
      if (!clean) return;
      setQueue((prev) =>
        prev.map((item) => (item.id === id ? { ...item, prompt: clean } : item))
      );
      notify('Queued message updated.', 'success');
    },
    [notify]
  );

  const handleForceSendQueueItem = useCallback(
    (id: string) => {
      const target = queueRef.current.find((q) => q.id === id);
      if (!target) return;
      const convId = activeConvId;
      setQueue((prev) => prev.filter((q) => q.id !== id));
      stopActiveGeneration();
      notify('Stopped previous response and sending queued message now.', 'info');
      setTimeout(() => {
        executePrompt({
          prompt: target.prompt,
          style: target.style,
          webSearch: target.webSearch,
          targetConvId: convId,
          drainQueueAfter: true,
        });
      }, 60);
    },
    [activeConvId, stopActiveGeneration, executePrompt, notify]
  );

  const handleForceSend = useCallback(() => {
    const text = composerValue.trim();
    if (!text) return;
    const convId = activeConvId;
    stopActiveGeneration();
    setComposerValue('');
    notify('Stopped previous response (partial text preserved) and sending now.', 'info');
    setTimeout(() => {
      executePrompt({
        prompt: text,
        style: activeStyle,
        webSearch: preferences.webSearchEnabled,
        targetConvId: convId,
        drainQueueAfter: true,
      });
    }, 60);
  }, [composerValue, activeConvId, stopActiveGeneration, executePrompt, activeStyle, preferences, notify]);

  const handleCancelQueueItem = (id: string) => {
    setQueue((prev) => prev.filter((q) => q.id !== id));
  };

  const handleNewChat = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (isGenerating) stopActiveGeneration();
    setActiveConvId(null);
    setComposerValue('');
    setQueue([]);
    setShowScrollBottom(false);
  }, [isGenerating, stopActiveGeneration]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      const target = conversationsRef.current.find((c) => c.id === id);
      if (!target) return;
      if (isGenerating && activeRunConvRef.current !== id) {
        stopActiveGeneration();
      }
      setActiveConvId(id);
      setProcessingPhase('idle');
      setStatusText('');
      shouldAutoScrollRef.current = true;
    },
    [isGenerating, stopActiveGeneration]
  );

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) {
      if (isGenerating) stopActiveGeneration();
      setActiveConvId(null);
    }
    notify('Conversation deleted.', 'info');
  };

  const handleRenameConversation = (id: string, title: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title, updatedAt: Date.now() } : c))
    );
  };

  const handleClearAllChats = () => {
    if (isGenerating) stopActiveGeneration();
    setConversations([]);
    setActiveConvId(null);
    setQueue([]);
    notify('All conversations cleared.', 'success');
  };

  /**
   * Edit a sent user message, delete its old AI response, and regenerate the new AI
   * response in the exact same area right beneath the edited user message.
   */
  const handleEditUserMessage = (userMsg: ChatMessage, newContent: string) => {
    if (!activeConversation) return;
    if (isGenerating) stopActiveGeneration();

    const userIdx = activeConversation.messages.findIndex((m) => m.id === userMsg.id);
    if (userIdx < 0) return;
    const historyBefore = activeConversation.messages.slice(0, userIdx);

    setTimeout(() => {
      executePrompt({
        prompt: newContent,
        style: activeStyle,
        webSearch: preferences.webSearchEnabled,
        targetConvId: activeConversation.id,
        editUserMessageId: userMsg.id,
        historyOverride: historyBefore,
        drainQueueAfter: false,
      });
    }, 30);
  };

  const handleRegenerate = (assistantMsg: ChatMessage) => {
    if (!activeConversation || isGenerating) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsg.id);
    if (idx < 0) return;

    const userIdx = [...activeConversation.messages.slice(0, idx)]
      .map((m, i) => ({ m, i }))
      .reverse()
      .find(({ m }) => m.role === 'user')?.i;

    if (userIdx === undefined) return;
    const prevUser = activeConversation.messages[userIdx];
    const historyBefore = activeConversation.messages.slice(0, userIdx);

    executePrompt({
      prompt: prevUser.content,
      style: activeStyle,
      webSearch: preferences.webSearchEnabled,
      targetConvId: activeConversation.id,
      replaceMessageId: assistantMsg.id,
      historyOverride: historyBefore,
      drainQueueAfter: false,
    });
  };

  const handleContinue = (assistantMsg: ChatMessage) => {
    if (!activeConversation || isGenerating) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsg.id);
    executePrompt({
      prompt: 'Continue your previous response smoothly without repeating earlier lines.',
      style: activeStyle,
      webSearch: false,
      targetConvId: activeConversation.id,
      skipUserMessage: false,
      historyOverride: activeConversation.messages.slice(0, Math.max(0, idx + 1)),
    });
  };

  const handleRetry = (assistantMsg: ChatMessage) => {
    if (!activeConversation || isGenerating) return;
    const prompt = assistantMsg.promptForRetry;
    if (!prompt) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsg.id);
    const historyBefore = idx > 0 ? activeConversation.messages.slice(0, idx - 1) : [];

    executePrompt({
      prompt,
      style: activeStyle,
      webSearch: preferences.webSearchEnabled,
      targetConvId: activeConversation.id,
      replaceMessageId: assistantMsg.id,
      historyOverride: historyBefore,
      drainQueueAfter: false,
    });
  };

  const handleFeedback = (msgId: string, feedback: 'like' | 'dislike') => {
    if (!activeConversation) return;
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== activeConversation.id) return c;
        return {
          ...c,
          messages: c.messages.map((m) =>
            m.id === msgId ? { ...m, feedback: m.feedback === feedback ? null : feedback } : m
          ),
        };
      })
    );
    notify(
      feedback === 'like' ? 'Thanks for the positive feedback!' : 'Feedback recorded locally.',
      'success'
    );
  };

  const handleCopy = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      notify('Copied to clipboard.', 'success');
    } catch {
      notify('Clipboard access blocked by browser.', 'warning');
    }
  };

  const handleShare = async (msg: ChatMessage) => {
    const textWithLink = `${msg.content}\n\n— Open GPT (Open Lite)\n${WEBSITE_URL}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Open GPT — Open Lite',
          text: `${msg.content}\n\n— Open GPT (Open Lite)`,
          url: WEBSITE_URL,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await handleCopy(textWithLink);
  };

  const handleReport = (assistantMsg: ChatMessage) => {
    if (!activeConversation) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsg.id);
    const prevUser = [...activeConversation.messages.slice(0, Math.max(0, idx))]
      .reverse()
      .find((m) => m.role === 'user');
    setReportTarget({
      message: assistantMsg,
      question: prevUser?.content ?? '',
    });
  };

  const handleExportData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'Open GPT (Open Lite)',
      conversations,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `open-gpt-chats-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported your conversations to JSON.', 'success');
  };

  const handleToggleAutoSpeak = useCallback(() => {
    setPreferences((prev) => {
      const next = !prev.autoSpeak;
      if (!next) {
        stopSpeaking();
      }
      notify(
        next
          ? 'Auto-speak enabled — AI answers will be read aloud automatically.'
          : 'Auto-speak disabled.',
        'info'
      );
      return { ...prev, autoSpeak: next };
    });
  }, [notify]);

  const handleClearAllData = async (clearModelCache: boolean) => {
    if (isGenerating) stopActiveGeneration();
    aiEngine.dispose();
    await clearAllLocalData(clearModelCache);
    setConversations([]);
    setActiveConvId(null);
    setQueue([]);
    setPreferences({ ...DEFAULT_PREFERENCES, hasSeenWelcome: true });
    notify(
      clearModelCache
        ? 'All local data and cached AI models cleared.'
        : 'All local encrypted data cleared.',
      'success'
    );
  };

  useEffect(() => {
    if (isMobileDevice) return;
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      } else if (e.altKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        handleNewChat();
      } else if (e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [isMobileDevice, handleNewChat]);

  const openSettings = (tab: 'general' | 'privacy' | 'security' | 'about' = 'general') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const latestAssistantId = useMemo(() => {
    if (!activeConversation) return null;
    const rev = [...activeConversation.messages].reverse().find((m) => m.role === 'assistant');
    return rev?.id ?? null;
  }, [activeConversation]);

  if (isMobileDevice) {
    return <DesktopOnlyScreen />;
  }

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden ambient-canvas">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[var(--accent)] focus:text-[var(--text-on-accent)] focus:text-xs focus:font-semibold"
      >
        Skip to chat
      </a>
      <div className="sr-only" aria-live="polite" role="status">
        {isGenerating ? statusText || 'Generating response' : ''}
      </div>
      <Sidebar
        conversations={conversations}
        activeId={activeConvId}
        open={sidebarOpen}
        onCloseMobile={() => {
          if (window.innerWidth < 1024) setSidebarOpen(false);
        }}
        onToggleCollapse={() => setSidebarOpen((v) => !v)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onClearAll={handleClearAllChats}
        onOpenSettings={openSettings}
        displayName={preferences.displayName}
        themeMode={preferences.theme}
        resolvedTheme={resolvedTheme}
        onToggleTheme={() =>
          updatePreferences({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
        }
      />

      <main id="main-content" className="flex-1 flex flex-col min-w-0 h-full relative">
        <header className="shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/75 backdrop-blur-md z-20">
          <div className="flex items-center gap-2 min-w-0">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                title="Open sidebar"
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
              >
                <i className="bx bx-menu text-xl" aria-hidden="true" />
              </button>
            )}
            {!sidebarOpen && (
              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                aria-label="Open GPT home"
              >
                <OpenGptLogo size={24} showWordmark={!activeConversation} active={isGenerating} />
              </button>
            )}
            {activeConversation && (
              <h2 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate max-w-[115px] sm:max-w-xs ml-0.5">
                {activeConversation.title}
              </h2>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Open command palette"
              title="Quick commands (Ctrl+K)"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
            >
              <i className="bx bx-search text-sm" aria-hidden="true" />
              <kbd className="font-mono text-[10px] opacity-80">Ctrl K</kbd>
            </button>
            <EngineStatusBar
              snapshot={engineSnapshot}
              selectedModelId={preferences.modelId}
              onSelectModel={(modelId) => {
                updatePreferences({ modelId });
                notify('Model updated. It will initialize on your next prompt.', 'info');
              }}
              onLoadModel={(modelId) => {
                aiEngine
                  .ensureLoaded(modelId)
                  .then(() => notify('Open Lite is loaded and ready!', 'success'))
                  .catch((err) =>
                    notify(
                      err instanceof Error ? err.message : 'Model failed to load.',
                      'error'
                    )
                  );
              }}
            />
            <button
              type="button"
              onClick={() => openSettings('general')}
              aria-label="Open settings"
              title="Settings"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
            >
              <i className="bx bx-cog text-lg" aria-hidden="true" />
            </button>
          </div>
        </header>

        {engineSnapshot.status === 'loading' && (
          <div className="shrink-0 px-4 py-2 bg-[var(--accent-soft)] border-b border-[var(--accent)]/20 flex items-center gap-3 text-xs animate-fade-in">
            <i className="bx bx-loader-alt bx-spin text-base text-[var(--accent)] shrink-0" aria-hidden="true" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-medium text-[var(--text-primary)] truncate">
                  {engineSnapshot.statusMessage}
                </span>
                <span className="font-mono text-[11px] text-[var(--accent)] shrink-0">
                  {engineSnapshot.overallProgress}%
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--bg-surface)]/70 overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-300 rounded-full"
                  style={{ width: `${Math.max(3, engineSnapshot.overallProgress)}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {!activeConversation ? (
          <HomeView
            displayName={preferences.displayName}
            composerValue={composerValue}
            onComposerChange={setComposerValue}
            onSend={handleSend}
            onQueue={handleQueue}
            onForceSend={handleForceSend}
            onStop={stopActiveGeneration}
            isGenerating={isGenerating}
            queue={queue}
            onEditQueueItem={handleEditQueueItem}
            onForceSendQueueItem={handleForceSendQueueItem}
            onCancelQueueItem={handleCancelQueueItem}
            style={activeStyle}
            onStyleChange={setActiveStyle}
            webSearchEnabled={preferences.webSearchEnabled}
            onToggleWebSearch={() =>
              updatePreferences({ webSearchEnabled: !preferences.webSearchEnabled })
            }
            autoSpeakEnabled={preferences.autoSpeak}
            onToggleAutoSpeak={handleToggleAutoSpeak}
          />
        ) : (
          <>
            <div
              key={activeConversation.id}
              ref={chatScrollRef}
              onScroll={handleChatScroll}
              className="flex-1 overflow-y-auto custom-scroll px-4 sm:px-6 py-6"
            >
              <div className="max-w-3xl mx-auto space-y-6 pb-4">
                {activeConversation.messages.length === 0 ? (
                  <p className="text-center text-sm text-[var(--text-muted)] py-12">
                    Continue typing below to chat in this conversation.
                  </p>
                ) : (
                  activeConversation.messages.map((msg) => (
                    <MessageBubble
                      key={msg.id}
                      message={msg}
                      isLatestAssistant={msg.id === latestAssistantId}
                      isGenerating={isGenerating}
                      processingPhase={processingPhase}
                      statusText={statusText}
                      speechVoiceURI={preferences.speechVoiceURI}
                      speechRate={preferences.speechRate}
                      speechPitch={preferences.speechPitch}
                      onCopy={handleCopy}
                      onEditUserMessage={handleEditUserMessage}
                      onRegenerate={handleRegenerate}
                      onContinue={handleContinue}
                      onStop={stopActiveGeneration}
                      onFeedback={handleFeedback}
                      onReport={handleReport}
                      onShare={handleShare}
                      onRetry={handleRetry}
                    />
                  ))
                )}
                <div ref={endOfChatRef} className="h-2" />
              </div>
            </div>

            <div className="relative shrink-0 px-3 sm:px-5 pt-2 pb-safe bg-gradient-to-t from-[var(--bg-canvas)] via-[var(--bg-canvas)]/95 to-transparent">
              {showScrollBottom && (
                <button
                  type="button"
                  onClick={scrollToLatest}
                  aria-label="Scroll to latest message"
                  title="Scroll to latest message"
                  className="absolute -top-10 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-3 py-1.5 rounded-full glass-panel shadow-[var(--shadow-md)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)] transition-all cursor-pointer animate-fade-slide"
                >
                  <i className="bx bx-down-arrow-alt text-base text-[var(--accent)]" aria-hidden="true" />
                  Latest
                </button>
              )}
              <Composer
                value={composerValue}
                onChange={setComposerValue}
                onSend={() => handleSend()}
                onQueue={handleQueue}
                onForceSend={handleForceSend}
                onStop={stopActiveGeneration}
                isGenerating={isGenerating}
                queue={queue}
                onEditQueueItem={handleEditQueueItem}
                onForceSendQueueItem={handleForceSendQueueItem}
                onCancelQueueItem={handleCancelQueueItem}
                style={activeStyle}
                onStyleChange={setActiveStyle}
                webSearchEnabled={preferences.webSearchEnabled}
                onToggleWebSearch={() =>
                  updatePreferences({ webSearchEnabled: !preferences.webSearchEnabled })
                }
                autoSpeakEnabled={preferences.autoSpeak}
                onToggleAutoSpeak={handleToggleAutoSpeak}
                placeholder="Continue this chat..."
              />
            </div>
          </>
        )}
      </main>

      <WelcomeModal
        open={hydrated && !preferences.hasSeenWelcome}
        onComplete={(name) => {
          updatePreferences({
            displayName: sanitizeDisplayName(name),
            hasSeenWelcome: true,
          });
        }}
      />

      {settingsOpen && (
        <Suspense fallback={null}>
          <LazySettingsModal
            open={settingsOpen}
            initialTab={settingsTab}
            preferences={preferences}
            onUpdatePreferences={updatePreferences}
            onExportData={handleExportData}
            onClearAllData={handleClearAllData}
            onClose={() => setSettingsOpen(false)}
          />
        </Suspense>
      )}

      {reportTarget && (
        <Suspense fallback={null}>
          <LazyReportModal
            message={reportTarget.message}
            question={reportTarget.question}
            onClose={() => setReportTarget(null)}
            onNotify={notify}
          />
        </Suspense>
      )}

      {commandOpen && (
        <Suspense fallback={null}>
          <LazyCommandPalette
            open={commandOpen}
            onClose={() => setCommandOpen(false)}
            conversations={conversations}
            selectedModelId={preferences.modelId}
            resolvedTheme={resolvedTheme}
            onNewChat={handleNewChat}
            onSelectConversation={handleSelectConversation}
            onSelectModel={(modelId) => {
              updatePreferences({ modelId });
              notify('Model updated. It will initialize on your next prompt.', 'info');
            }}
            onToggleTheme={() =>
              updatePreferences({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
            }
            onOpenSettings={openSettings}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
          />
        </Suspense>
      )}

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
};

export default App;

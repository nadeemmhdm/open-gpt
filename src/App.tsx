import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import { runAssistantPipeline } from './services/orchestrator';
import { generateId, sanitizeDisplayName } from './services/sanitizer';
import { useResolvedTheme } from './hooks/useTheme';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { MessageBubble } from './components/MessageBubble';
import { Composer } from './components/Composer';
import { EngineStatusBar } from './components/EngineStatusBar';
import { WelcomeModal } from './components/WelcomeModal';
import { KnowledgeModal } from './components/KnowledgeModal';
import { SettingsModal } from './components/SettingsModal';
import { ReportModal } from './components/ReportModal';
import { ToastContainer, type ToastItem } from './components/Toast';
import { OpenGptLogo } from './components/OpenGptLogo';

function createConversationTitle(prompt: string): string {
  const clean = prompt.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New conversation';
  return clean.length > 46 ? `${clean.slice(0, 46)}…` : clean;
}

export const App: React.FC = () => {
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

  // Modals
  const [knowledgeOpen, setKnowledgeOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'privacy' | 'security' | 'about'>(
    'general'
  );
  const [reportTarget, setReportTarget] = useState<{
    message: ChatMessage;
    question: string;
  } | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Refs for cancellation & reliable queue draining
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

  queueRef.current = queue;
  conversationsRef.current = conversations;
  preferencesRef.current = preferences;

  const resolvedTheme = useResolvedTheme(preferences.theme);

  const notify = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Subscribe to AI engine status updates + detect WebGPU/WASM upfront
  useEffect(() => {
    const unsub = aiEngine.subscribe(setEngineSnapshot);
    aiEngine.detectDevice().catch(() => {});
    return unsub;
  }, []);

  // Hydrate encrypted local preferences & conversations on startup
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [loadedPrefs, loadedConvs] = await Promise.all([
          loadPreferences(),
          loadConversations(),
        ]);
        if (!mounted) return;
        setPreferences(loadedPrefs);
        setActiveStyle(loadedPrefs.defaultStyle);
        setConversations(loadedConvs);
      } catch {
        // continue with fresh state
      } finally {
        if (mounted) setHydrated(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist encrypted preferences
  useEffect(() => {
    if (!hydrated) return;
    savePreferences(preferences).catch(() => {});
  }, [preferences, hydrated]);

  // Persist encrypted conversations (lightly debounced so streaming stays smooth)
  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      saveConversations(conversations).catch(() => {});
    }, 280);
    return () => clearTimeout(timer);
  }, [conversations, hydrated]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? null,
    [conversations, activeConvId]
  );

  // Smooth auto-scroll on new messages / streaming tokens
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
  };

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
      if (patch.displayName !== undefined) {
        notify(
          patch.displayName
            ? `Display name updated to "${patch.displayName}".`
            : 'Display name cleared.',
          'success'
        );
      }
    },
    [notify]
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
   * Core generation execution for a prompt (or continuation/regeneration).
   */
  const executePrompt = useCallback(
    async (opts: {
      prompt: string;
      style: ResponseStyleId;
      webSearch: boolean;
      useKnowledge: boolean;
      targetConvId?: string | null;
      skipUserMessage?: boolean;
      historyOverride?: ChatMessage[];
      forceWebSearch?: boolean;
      drainQueueAfter?: boolean;
    }) => {
      const cleanPrompt = opts.prompt.trim();
      if (!cleanPrompt) return;

      const runId = generateId('run');
      cancelTokenRef.current = { cancelled: false, runId };
      shouldAutoScrollRef.current = true;

      let convId = opts.targetConvId ?? activeConvId;
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: generateId('msg-u'),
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
      setStatusText('Understanding your question...');

      const prefs = preferencesRef.current;
      let stoppedByUser = false;

      try {
        const res = await runAssistantPipeline(
          {
            prompt: cleanPrompt,
            history: historyForModel,
            modelId: prefs.modelId,
            style: opts.style,
            displayName: prefs.displayName,
            webSearchEnabled: opts.webSearch,
            knowledgeEnabled: opts.useKnowledge,
            autoSaveKnowledge: prefs.autoSaveKnowledge,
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
          patchAssistantMessage(convId, assistantMsg.id, {
            content:
              res.content.trim().length > 0
                ? res.content
                : stoppedByUser
                  ? '_Generation was stopped before completion._'
                  : 'I could not generate a complete answer for that request. Please try rephrasing.',
            sourceType: res.sourceType,
            sources: res.sources,
            knowledgeMatchScore: res.knowledgeMatchScore,
            knowledgeSource: res.knowledgeSource,
            status: stoppedByUser ? 'stopped' : 'complete',
          });
        }
      } catch (err) {
        if (cancelTokenRef.current.runId === runId && !cancelTokenRef.current.cancelled) {
          patchAssistantMessage(convId, assistantMsg.id, {
            status: 'error',
            errorMessage:
              err instanceof Error
                ? err.message
                : 'Failed to run the local AI model. Check your connection or choose a smaller model.',
          });
        }
      } finally {
        if (cancelTokenRef.current.runId === runId) {
          setIsGenerating(false);
          setProcessingPhase('idle');
          setStatusText('');

          // Automatically drain queued messages in order when not force-interrupted
          if (opts.drainQueueAfter !== false && !stoppedByUser && queueRef.current.length > 0) {
            const [nextItem, ...rest] = queueRef.current;
            setQueue(rest);
            setTimeout(() => {
              executePrompt({
                prompt: nextItem.prompt,
                style: nextItem.style,
                webSearch: nextItem.webSearch,
                useKnowledge: nextItem.useKnowledge,
                targetConvId: convId,
              });
            }, 140);
          }
        }
      }
    },
    [activeConvId, patchAssistantMessage]
  );

  const handleSend = useCallback(
    (overridePrompt?: string, overrideStyle?: ResponseStyleId) => {
      const text = (overridePrompt ?? composerValue).trim();
      if (!text) return;
      if (isGenerating) return;
      setComposerValue('');
      executePrompt({
        prompt: text,
        style: overrideStyle ?? activeStyle,
        webSearch: preferences.webSearchEnabled,
        useKnowledge: preferences.knowledgeEnabled,
      });
    },
    [composerValue, isGenerating, executePrompt, activeStyle, preferences]
  );

  const handleQueue = useCallback(() => {
    const text = composerValue.trim();
    if (!text) return;
    // Prevent duplicate queued submissions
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
      useKnowledge: preferences.knowledgeEnabled,
      createdAt: Date.now(),
    };
    setQueue((prev) => [...prev, item]);
    setComposerValue('');
    notify('Message queued — it will send automatically when done.', 'info');
  }, [composerValue, activeStyle, preferences, notify]);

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
        useKnowledge: preferences.knowledgeEnabled,
        targetConvId: convId,
        drainQueueAfter: true,
      });
    }, 60);
  }, [composerValue, activeConvId, stopActiveGeneration, executePrompt, activeStyle, preferences, notify]);

  const handleCancelQueueItem = (id: string) => {
    setQueue((prev) => prev.filter((q) => q.id !== id));
  };

  const handleNewChat = () => {
    if (isGenerating) stopActiveGeneration();
    setActiveConvId(null);
    setComposerValue('');
    setQueue([]);
  };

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

  const handleRegenerate = (assistantMsg: ChatMessage) => {
    if (!activeConversation || isGenerating) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === assistantMsg.id);
    if (idx < 0) return;
    const prevUser = [...activeConversation.messages.slice(0, idx)]
      .reverse()
      .find((m) => m.role === 'user');
    if (!prevUser) return;
    const historyBefore = activeConversation.messages.slice(0, idx - 1);
    executePrompt({
      prompt: prevUser.content,
      style: activeStyle,
      webSearch: preferences.webSearchEnabled,
      useKnowledge: false,
      targetConvId: activeConversation.id,
      skipUserMessage: true,
      historyOverride: historyBefore,
    });
  };

  const handleContinue = (assistantMsg: ChatMessage) => {
    if (!activeConversation || isGenerating) return;
    executePrompt({
      prompt: `Please continue your previous response smoothly from where you left off without repeating earlier paragraphs.`,
      style: activeStyle,
      webSearch: false,
      useKnowledge: false,
      targetConvId: activeConversation.id,
      skipUserMessage: false,
      historyOverride: activeConversation.messages.slice(0, activeConversation.messages.indexOf(assistantMsg) + 1),
    });
  };

  const handleRetry = (assistantMsg: ChatMessage) => {
    if (!activeConversation || isGenerating) return;
    const prompt = assistantMsg.promptForRetry;
    if (!prompt) return;
    executePrompt({
      prompt,
      style: activeStyle,
      webSearch: preferences.webSearchEnabled,
      useKnowledge: preferences.knowledgeEnabled,
      targetConvId: activeConversation.id,
      skipUserMessage: true,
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
      notify('Response copied to clipboard.', 'success');
    } catch {
      notify('Clipboard access blocked by browser.', 'warning');
    }
  };

  const handleShare = async (msg: ChatMessage) => {
    const text = `${msg.content}\n\n— Generated locally with Open GPT`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Open GPT Response', text });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await handleCopy(text);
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
      app: 'Open GPT',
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

  const openSettings = (tab: 'general' | 'privacy' | 'security' | 'about' = 'general') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const latestAssistantId = useMemo(() => {
    if (!activeConversation) return null;
    const rev = [...activeConversation.messages].reverse().find((m) => m.role === 'assistant');
    return rev?.id ?? null;
  }, [activeConversation]);

  return (
    <div className="flex h-full w-full overflow-hidden ambient-canvas">
      {/* Sidebar */}
      <Sidebar
        conversations={conversations}
        activeId={activeConvId}
        open={sidebarOpen}
        onCloseMobile={() => {
          if (window.innerWidth < 1024) setSidebarOpen(false);
        }}
        onToggleCollapse={() => setSidebarOpen((v) => !v)}
        onNewChat={handleNewChat}
        onSelectConversation={(id) => {
          if (isGenerating) stopActiveGeneration();
          setActiveConvId(id);
          shouldAutoScrollRef.current = true;
        }}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onClearAll={handleClearAllChats}
        onOpenKnowledge={() => setKnowledgeOpen(true)}
        onOpenSettings={openSettings}
        displayName={preferences.displayName}
        themeMode={preferences.theme}
        resolvedTheme={resolvedTheme}
        onToggleTheme={() =>
          updatePreferences({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
        }
      />

      {/* Main Column */}
      <main className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Top Bar */}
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
                className="hidden sm:inline-flex items-center gap-1.5 cursor-pointer"
                aria-label="Open GPT home"
              >
                <OpenGptLogo size={26} showWordmark active={isGenerating} />
              </button>
            )}
            {activeConversation && (
              <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate max-w-[160px] sm:max-w-xs ml-1">
                {activeConversation.title}
              </h2>
            )}
          </div>

          <div className="flex items-center gap-2">
            <EngineStatusBar
              snapshot={engineSnapshot}
              selectedModelId={preferences.modelId}
              onSelectModel={(modelId) => {
                updatePreferences({ modelId });
                notify('Model selection updated. It will initialize on your next prompt.', 'info');
              }}
              onLoadModel={(modelId) => {
                aiEngine
                  .ensureLoaded(modelId)
                  .then(() => notify('Local AI model is loaded and ready!', 'success'))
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

        {/* First-time model download progress ribbon */}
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

        {/* Active View: Homepage OR Conversation Stream */}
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
            onCancelQueueItem={handleCancelQueueItem}
            style={activeStyle}
            onStyleChange={setActiveStyle}
            webSearchEnabled={preferences.webSearchEnabled}
            onToggleWebSearch={() =>
              updatePreferences({ webSearchEnabled: !preferences.webSearchEnabled })
            }
            knowledgeEnabled={preferences.knowledgeEnabled}
            onToggleKnowledge={() =>
              updatePreferences({ knowledgeEnabled: !preferences.knowledgeEnabled })
            }
          />
        ) : (
          <>
            <div
              ref={chatScrollRef}
              onScroll={handleChatScroll}
              className="flex-1 overflow-y-auto custom-scroll px-4 sm:px-6 py-6"
            >
              <div className="max-w-3xl mx-auto space-y-6 pb-4">
                {activeConversation.messages.map((msg) => (
                  <MessageBubble
                    key={msg.id}
                    message={msg}
                    isLatestAssistant={msg.id === latestAssistantId}
                    isGenerating={isGenerating}
                    processingPhase={processingPhase}
                    statusText={statusText}
                    onCopy={handleCopy}
                    onRegenerate={handleRegenerate}
                    onContinue={handleContinue}
                    onStop={stopActiveGeneration}
                    onFeedback={handleFeedback}
                    onReport={handleReport}
                    onShare={handleShare}
                    onRetry={handleRetry}
                  />
                ))}
                <div ref={endOfChatRef} className="h-2" />
              </div>
            </div>

            {/* Bottom-aligned Active Chat Composer */}
            <div className="shrink-0 px-3 sm:px-5 pt-2 pb-safe bg-gradient-to-t from-[var(--bg-canvas)] via-[var(--bg-canvas)]/95 to-transparent">
              <Composer
                value={composerValue}
                onChange={setComposerValue}
                onSend={() => handleSend()}
                onQueue={handleQueue}
                onForceSend={handleForceSend}
                onStop={stopActiveGeneration}
                isGenerating={isGenerating}
                queue={queue}
                onCancelQueueItem={handleCancelQueueItem}
                style={activeStyle}
                onStyleChange={setActiveStyle}
                webSearchEnabled={preferences.webSearchEnabled}
                onToggleWebSearch={() =>
                  updatePreferences({ webSearchEnabled: !preferences.webSearchEnabled })
                }
                knowledgeEnabled={preferences.knowledgeEnabled}
                onToggleKnowledge={() =>
                  updatePreferences({ knowledgeEnabled: !preferences.knowledgeEnabled })
                }
              />
            </div>
          </>
        )}
      </main>

      {/* Modals */}
      <WelcomeModal
        open={hydrated && !preferences.hasSeenWelcome}
        onComplete={(name) => {
          updatePreferences({
            displayName: sanitizeDisplayName(name),
            hasSeenWelcome: true,
          });
        }}
      />

      <KnowledgeModal
        open={knowledgeOpen}
        onClose={() => setKnowledgeOpen(false)}
        onNotify={notify}
      />

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        preferences={preferences}
        onUpdatePreferences={updatePreferences}
        onExportData={handleExportData}
        onClearAllData={handleClearAllData}
        onClose={() => setSettingsOpen(false)}
      />

      <ReportModal
        message={reportTarget?.message ?? null}
        question={reportTarget?.question ?? ''}
        onClose={() => setReportTarget(null)}
        onNotify={notify}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
};

export default App;

import React, { useMemo, useState } from 'react';
import type { Conversation, ThemeMode } from '../types';
import { CHAT_RETENTION_DAYS, getDaysRemaining } from '../services/storage';
import { OpenGptLogo } from './OpenGptLogo';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  open: boolean;
  onCloseMobile: () => void;
  onToggleCollapse: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onClearAll: () => void;
  onOpenSettings: (tab?: 'general' | 'privacy' | 'security' | 'about') => void;
  displayName: string;
  themeMode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeId,
  open,
  onCloseMobile,
  onToggleCollapse,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onClearAll,
  onOpenSettings,
  displayName,
  resolvedTheme,
  onToggleTheme,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const startRename = (c: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(c.id);
    setEditingTitle(c.title);
  };

  const commitRename = () => {
    if (editingId && editingTitle.trim()) {
      onRenameConversation(editingId, editingTitle.trim().slice(0, 80));
    }
    setEditingId(null);
    setEditingTitle('');
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] lg:hidden animate-fade-in"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Conversation history and navigation"
        className={`fixed lg:static inset-y-0 left-0 z-50 flex flex-col w-[276px] shrink-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] transition-all duration-250 ease-out ${
          open
            ? 'translate-x-0 lg:w-[276px]'
            : '-translate-x-full lg:translate-x-0 lg:w-0 lg:border-r-0 lg:overflow-hidden'
        }`}
      >
        <div className="flex flex-col h-full w-[276px]">
          <div className="flex items-center justify-between px-3.5 pt-3.5 pb-2.5">
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onCloseMobile();
              }}
              className="flex items-center gap-2 cursor-pointer"
              aria-label="Open GPT home"
            >
              <OpenGptLogo size={30} showWordmark />
            </button>
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
            >
              <i className="bx bx-dock-left text-lg" aria-hidden="true" />
            </button>
          </div>

          <div className="px-3 mb-2">
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onCloseMobile();
              }}
              className="w-full inline-flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold bg-[var(--bg-surface)] hover:bg-[var(--accent-soft)] border border-[var(--border-subtle)] hover:border-[var(--accent)]/30 text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-all cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <i className="bx bx-message-square-add text-lg text-[var(--accent)]" aria-hidden="true" />
                New chat
              </span>
              <i className="bx bx-plus text-base text-[var(--text-muted)]" aria-hidden="true" />
            </button>
          </div>

          <div className="px-3 mb-2">
            <div className="relative">
              <i
                className="bx bx-search absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search history..."
                aria-label="Search conversation history"
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[var(--bg-canvas)]/70 border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] outline-none transition"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto custom-scroll px-2.5 pb-2">
            <div className="flex items-center justify-between px-2 py-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Recent Chats ({filtered.length})
              </span>
              {conversations.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmClear((v) => !v)}
                  className="text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                >
                  {confirmClear ? 'Cancel' : 'Clear all'}
                </button>
              )}
            </div>

            {confirmClear && (
              <div className="mx-1 mb-2 p-2.5 rounded-xl bg-red-500/10 border border-[var(--danger)]/25 text-xs">
                <p className="text-[var(--text-primary)] font-medium mb-2">
                  Delete all saved chats?
                </p>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                    }}
                    className="flex-1 py-1 rounded-lg bg-[var(--danger)] text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Delete all
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="flex-1 py-1 rounded-lg bg-[var(--bg-muted)] text-[var(--text-primary)] text-[11px] font-medium cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs text-[var(--text-muted)]">
                <i className="bx bx-chat text-2xl opacity-45 mb-1.5 block" aria-hidden="true" />
                {searchQuery
                  ? 'No matching chats found.'
                  : `Your conversations appear here and auto-delete after ${CHAT_RETENTION_DAYS} days.`}
              </div>
            ) : (
              <ul className="space-y-0.5">
                {filtered.map((conv) => {
                  const isActive = conv.id === activeId;
                  const isEditing = editingId === conv.id;
                  const daysLeft = getDaysRemaining(conv.updatedAt);
                  return (
                    <li key={conv.id} className="group relative">
                      {isEditing ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            commitRename();
                          }}
                          className="flex items-center gap-1 px-2 py-1"
                        >
                          <input
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onBlur={commitRename}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') setEditingId(null);
                            }}
                            aria-label="Rename conversation"
                            className="flex-1 px-2 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--accent)] text-xs text-[var(--text-primary)] outline-none"
                          />
                        </form>
                      ) : (
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onCloseMobile();
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectConversation(conv.id);
                              onCloseMobile();
                            }
                          }}
                          title={`${conv.title} · Auto-deletes in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
                          className={`flex items-center gap-1.5 rounded-xl px-2.5 py-2 transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-sm)] border border-[var(--border-subtle)]'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] border border-transparent'
                          }`}
                        >
                          <i
                            className={`bx bx-message-rounded-dots text-sm shrink-0 ${
                              isActive ? 'text-[var(--accent)]' : 'opacity-60'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="flex-1 min-w-0 truncate text-xs font-medium">
                            {conv.title}
                          </span>

                          {daysLeft <= 5 && (
                            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-[var(--warning)] shrink-0 group-hover:hidden">
                              {daysLeft}d
                            </span>
                          )}

                          <div className="flex items-center gap-0.5 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={(e) => startRename(conv, e)}
                              aria-label="Rename conversation"
                              title="Rename"
                              className="p-1 rounded-md hover:bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                            >
                              <i className="bx bx-edit-alt text-sm" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteConversation(conv.id);
                              }}
                              aria-label="Delete conversation"
                              title="Delete"
                              className="p-1 rounded-md hover:bg-red-500/10 text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                            >
                              <i className="bx bx-trash text-sm" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            <p className="mt-3 px-2 text-[10px] text-[var(--text-muted)] flex items-center gap-1 opacity-80">
              <i className="bx bx-time text-xs shrink-0" aria-hidden="true" />
              Chats auto-delete after {CHAT_RETENTION_DAYS} days.
            </p>
          </div>

          <div className="p-2.5 border-t border-[var(--border-subtle)] space-y-1">
            <button
              type="button"
              onClick={() => {
                onOpenSettings('privacy');
                onCloseMobile();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
            >
              <i className="bx bx-shield-quarter text-base text-[var(--accent)]" aria-hidden="true" />
              Privacy & Settings
            </button>

            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface)]/70 border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => onOpenSettings('general')}
                className="flex items-center gap-2 min-w-0 cursor-pointer"
                title="Edit display name"
              >
                <span className="w-6 h-6 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] inline-flex items-center justify-center text-xs font-bold shrink-0">
                  {displayName ? displayName.charAt(0).toUpperCase() : <i className="bx bx-user" />}
                </span>
                <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                  {displayName || 'Guest'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
                title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
                className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer shrink-0"
              >
                <i
                  className={`bx ${resolvedTheme === 'dark' ? 'bx-sun' : 'bx-moon'} text-base`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};

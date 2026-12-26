import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Conversation } from '../types';
import { MODEL_CATALOG } from '../config/models';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: string;
  shortcut?: string;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  conversations: Conversation[];
  selectedModelId: string;
  resolvedTheme: 'light' | 'dark';
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onSelectModel: (modelId: string) => void;
  onToggleTheme: () => void;
  onOpenSettings: (tab: 'general' | 'privacy' | 'security' | 'about') => void;
  onToggleSidebar: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  conversations,
  selectedModelId,
  resolvedTheme,
  onNewChat,
  onSelectConversation,
  onSelectModel,
  onToggleTheme,
  onOpenSettings,
  onToggleSidebar,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const commands = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      {
        id: 'new-chat',
        group: 'Actions',
        label: 'New chat',
        icon: 'bx-message-square-add',
        shortcut: 'Alt+N',
        action: onNewChat,
      },
      {
        id: 'toggle-sidebar',
        group: 'Actions',
        label: 'Toggle sidebar',
        icon: 'bx-dock-left',
        shortcut: 'Alt+S',
        action: onToggleSidebar,
      },
      {
        id: 'toggle-theme',
        group: 'Actions',
        label: `Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`,
        icon: resolvedTheme === 'dark' ? 'bx-sun' : 'bx-moon',
        action: onToggleTheme,
      },
      {
        id: 'open-settings',
        group: 'Navigation',
        label: 'Open Settings',
        icon: 'bx-cog',
        action: () => onOpenSettings('general'),
      },
      {
        id: 'open-privacy',
        group: 'Navigation',
        label: 'Privacy & Local Data',
        icon: 'bx-shield-quarter',
        action: () => onOpenSettings('privacy'),
      },
      {
        id: 'open-security',
        group: 'Navigation',
        label: 'Security Information',
        icon: 'bx-lock-alt',
        action: () => onOpenSettings('security'),
      },
    ];

    for (const model of MODEL_CATALOG) {
      items.push({
        id: `model-${model.id}`,
        group: 'Switch AI Model',
        label: model.name,
        hint: model.id === selectedModelId ? 'Active' : model.sizeLabel,
        icon: model.id === selectedModelId ? 'bx-check-circle' : 'bx-chip',
        action: () => onSelectModel(model.id),
      });
    }

    for (const conv of conversations.slice(0, 8)) {
      items.push({
        id: `conv-${conv.id}`,
        group: 'Recent Chats',
        label: conv.title,
        hint: `${conv.messages.length} msgs`,
        icon: 'bx-message-rounded-dots',
        action: () => onSelectConversation(conv.id),
      });
    }

    return items;
  }, [
    conversations,
    selectedModelId,
    resolvedTheme,
    onNewChat,
    onToggleSidebar,
    onToggleTheme,
    onOpenSettings,
    onSelectModel,
    onSelectConversation,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        (c.hint && c.hint.toLowerCase().includes(q))
    );
  }, [commands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      return;
    }
    if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].action();
      onClose();
    }
  };

  const groups = Array.from(new Set(filtered.map((i) => i.group)));

  return (
    <div
      className="fixed inset-0 z-[85] flex items-start justify-center pt-[12vh] px-4 bg-black/45 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-lg rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-[var(--shadow-lg)] overflow-hidden animate-scale-in">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
          <i className="bx bx-search text-lg text-[var(--text-muted)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to chat, switch model, or run a command..."
            aria-label="Search commands"
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[10px] font-mono text-[var(--text-muted)] border border-[var(--border-subtle)]">
            Esc
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto custom-scroll p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              No matching commands or chats.
            </p>
          ) : (
            groups.map((group) => (
              <div key={group} className="mb-2 last:mb-0">
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {group}
                </div>
                <ul role="listbox">
                  {filtered
                    .filter((item) => item.group === group)
                    .map((item) => {
                      const idx = filtered.indexOf(item);
                      const isActive = idx === activeIndex;
                      return (
                        <li key={item.id} role="option" aria-selected={isActive}>
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={() => {
                              item.action();
                              onClose();
                            }}
                            className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-[var(--accent-soft)] text-[var(--text-primary)]'
                                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]'
                            }`}
                          >
                            <i
                              className={`bx ${item.icon} text-base shrink-0 ${
                                isActive ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="flex-1 truncate font-medium">{item.label}</span>
                            {item.hint && (
                              <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                                {item.hint}
                              </span>
                            )}
                            {item.shortcut && (
                              <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] text-[10px] font-mono text-[var(--text-muted)] border border-[var(--border-subtle)] shrink-0">
                                {item.shortcut}
                              </kbd>
                            )}
                          </button>
                        </li>
                      );
                    })}
                </ul>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

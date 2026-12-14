import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Image as ImageIcon,
  MessageSquare,
  PanelLeftClose,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
  Check,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Conversation, SidebarView } from '../types/chat';
import { NexoraoLogo } from './NexoraoLogo';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  activeView: SidebarView;
  isOpenMobile: boolean;
  isCollapsedDesktop: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectView: (view: SidebarView) => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onTogglePinConversation: (id: string) => void;
  onClearAllHistory: () => void;
  onCloseMobile: () => void;
  onToggleCollapseDesktop: () => void;
}

function getTimeGroup(timestamp: number): string {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const oneDay = 86_400_000;

  if (timestamp >= startOfToday) return 'Today';
  if (timestamp >= startOfToday - oneDay) return 'Yesterday';
  if (timestamp >= startOfToday - 7 * oneDay) return 'Previous 7 Days';
  return 'Older';
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeConversationId,
  activeView,
  isOpenMobile,
  isCollapsedDesktop,
  searchQuery,
  onSearchChange,
  onSelectView,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onRenameConversation,
  onTogglePinConversation,
  onClearAllHistory,
  onCloseMobile,
  onToggleCollapseDesktop,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Cmd/Ctrl + K focuses Search Conversations
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape' && isOpenMobile) {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpenMobile, onCloseMobile]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const grouped = useMemo(() => {
    const pinned = filteredConversations.filter((c) => c.pinned);
    const unpinned = filteredConversations.filter((c) => !c.pinned);

    const groups: Array<{ label: string; items: Conversation[] }> = [];
    if (pinned.length > 0) {
      groups.push({ label: 'Pinned', items: pinned });
    }

    const bucketOrder = ['Today', 'Yesterday', 'Previous 7 Days', 'Older'];
    const map = new Map<string, Conversation[]>();
    for (const item of unpinned) {
      const label = getTimeGroup(item.updatedAt);
      const list = map.get(label) ?? [];
      list.push(item);
      map.set(label, list);
    }

    for (const label of bucketOrder) {
      const items = map.get(label);
      if (items && items.length > 0) {
        groups.push({ label, items });
      }
    }
    return groups;
  }, [filteredConversations]);

  const commitRename = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  const sidebarContent = (
    <div className="flex h-full w-full flex-col border-r border-slate-800/80 bg-[#070D1D] text-slate-200">
      {/* Brand header */}
      <div className="flex items-center justify-between gap-2 px-4 pt-4 pb-3">
        <button
          type="button"
          onClick={() => {
            onSelectView('chat');
            onCloseMobile();
          }}
          className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <NexoraoLogo size="sm" />
        </button>

        {/* Collapse on desktop, close on mobile */}
        <button
          type="button"
          onClick={onToggleCollapseDesktop}
          className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          title="Collapse sidebar"
          aria-label="Collapse sidebar"
        >
          <PanelLeftClose className="h-4.5 w-4.5" />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary New Chat Action */}
      <div className="px-3.5 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/50 transition-all hover:from-blue-500 hover:to-cyan-400 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="Workspace Navigation" className="px-3 pb-3 space-y-1">
        <button
          type="button"
          onClick={() => {
            onSelectView('chat');
            onCloseMobile();
          }}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            activeView === 'chat'
              ? 'bg-[#0F1B38] text-cyan-300 border border-cyan-500/25'
              : 'text-slate-300 hover:bg-slate-800/50 hover:text-white border border-transparent'
          }`}
        >
          <MessageSquare className="h-4 w-4 shrink-0" />
          <span>AI Chat</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('explore');
            onCloseMobile();
          }}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            activeView === 'explore'
              ? 'bg-[#0F1B38] text-cyan-300 border border-cyan-500/25'
              : 'text-slate-300 hover:bg-slate-800/50 hover:text-white border border-transparent'
          }`}
        >
          <Compass className="h-4 w-4 shrink-0" />
          <span>Explore</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSelectView('images');
            onCloseMobile();
          }}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            activeView === 'images'
              ? 'bg-[#0F1B38] text-cyan-300 border border-cyan-500/25'
              : 'text-slate-300 hover:bg-slate-800/50 hover:text-white border border-transparent'
          }`}
        >
          <ImageIcon className="h-4 w-4 shrink-0" />
          <span>Image Generation</span>
        </button>
      </nav>

      {/* Search Conversations */}
      <div className="px-3.5 pb-3 border-b border-slate-800/70">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search conversations..."
            aria-label="Search conversations"
            className="w-full rounded-xl border border-slate-800 bg-[#050914] py-2 pl-9 pr-8 text-xs text-slate-200 placeholder:text-slate-500 transition-colors focus:border-cyan-500/50 focus:outline-none focus:ring-1 focus:ring-cyan-500/30"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-slate-600">
              ⌘K
            </span>
          )}
        </div>
      </div>

      {/* Chat History Header */}
      <div className="flex items-center justify-between px-4 pt-3 pb-1.5">
        <span className="text-xs font-semibold tracking-wide text-slate-400">
          Chat History
        </span>
        {conversations.length > 0 && (
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            {conversations.length}
          </span>
        )}
      </div>

      {/* Scrollable Chat History List */}
      <div className="flex-1 overflow-y-auto px-2.5 py-1.5 space-y-4">
        {grouped.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-slate-500">
              {searchQuery
                ? 'No conversations match your search.'
                : 'Your recent conversations will appear here.'}
            </p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label} className="space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-500">
                {group.label}
              </div>
              {group.items.map((conv) => {
                const isActive = activeView === 'chat' && conv.id === activeConversationId;
                const isEditing = editingId === conv.id;

                return (
                  <div
                    key={conv.id}
                    className={`group relative flex items-center rounded-xl transition-colors ${
                      isActive
                        ? 'bg-[#0E1934] text-white border border-blue-500/30'
                        : 'text-slate-300 hover:bg-slate-800/45 hover:text-white border border-transparent'
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex w-full items-center gap-1 px-2 py-1.5">
                        <input
                          type="text"
                          value={editingTitle}
                          autoFocus
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(conv.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="min-w-0 flex-1 rounded-lg border border-cyan-500/40 bg-[#050914] px-2 py-1 text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(conv.id)}
                          className="rounded-md p-1 text-cyan-400 hover:bg-slate-800"
                          aria-label="Save title"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectConversation(conv.id);
                            onSelectView('chat');
                            onCloseMobile();
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left focus-visible:outline-none"
                        >
                          {conv.pinned && (
                            <Pin className="h-3 w-3 shrink-0 text-cyan-400" />
                          )}
                          <span className="truncate text-[13px] font-medium">
                            {conv.title}
                          </span>
                        </button>

                        {/* Hover Actions */}
                        <div
                          className={`flex items-center gap-0.5 pr-1.5 transition-opacity ${
                            isActive
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onTogglePinConversation(conv.id);
                            }}
                            title={conv.pinned ? 'Unpin' : 'Pin conversation'}
                            aria-label={conv.pinned ? 'Unpin conversation' : 'Pin conversation'}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700/60 hover:text-cyan-300"
                          >
                            <Pin className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingId(conv.id);
                              setEditingTitle(conv.title);
                            }}
                            title="Rename"
                            aria-label="Rename conversation"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700/60 hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteConversation(conv.id);
                            }}
                            title="Delete"
                            aria-label="Delete conversation"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-950/70 hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>

      {/* Footer Utilities */}
      <div className="border-t border-slate-800/70 p-3">
        {conversations.length > 0 && (
          <div className="mb-2">
            {confirmClearAll ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-950/25 px-3 py-2">
                <span className="text-xs text-rose-200">Clear all chats?</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllHistory();
                      setConfirmClearAll(false);
                    }}
                    className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="rounded-lg px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800/50 hover:text-rose-300"
              >
                <span className="flex items-center gap-2">
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear History</span>
                </span>
              </button>
            )}
          </div>
        )}

        <div className="flex items-center justify-between px-2 text-[11px] text-slate-500">
          <span>NEXORAO AI</span>
          <span aria-hidden="true">·</span>
          <span>Gemini Powered</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent / collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out overflow-hidden ${
          isCollapsedDesktop ? 'w-0' : 'w-[280px]'
        }`}
        aria-label="Sidebar"
      >
        <div className="h-full w-[280px]">{sidebarContent}</div>
      </aside>

      {/* Mobile & tablet slide-over drawer */}
      <AnimatePresence>
        {isOpenMobile && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 h-full w-[290px] max-w-[85vw] shadow-2xl"
              aria-label="Mobile Sidebar"
            >
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

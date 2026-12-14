import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eraser,
  ImagePlus,
  Menu,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  Square,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Attachment, ChatMessage, Conversation, ReasoningDepth } from '../types/chat';
import { WELCOME_PROMPTS } from '../data/exploreAssistants';
import { MarkdownRenderer } from './MarkdownRenderer';
import { NexoraoLogo } from './NexoraoLogo';

interface ChatViewProps {
  conversation: Conversation | null;
  isStreaming: boolean;
  reasoningDepth: ReasoningDepth;
  isSidebarCollapsedDesktop: boolean;
  onChangeReasoningDepth: (depth: ReasoningDepth) => void;
  onOpenMobileSidebar: () => void;
  onExpandDesktopSidebar: () => void;
  onSendMessage: (text: string, attachments?: Attachment[]) => void;
  onStopStreaming: () => void;
  onRegenerateMessage: (assistantMessageId: string) => void;
  onEditUserMessage: (userMessageId: string, newText: string) => void;
  onClearConversation: () => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, title: string) => void;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const ChatView: React.FC<ChatViewProps> = ({
  conversation,
  isStreaming,
  reasoningDepth,
  isSidebarCollapsedDesktop,
  onChangeReasoningDepth,
  onOpenMobileSidebar,
  onExpandDesktopSidebar,
  onSendMessage,
  onStopStreaming,
  onRegenerateMessage,
  onEditUserMessage,
  onClearConversation,
  onNewChat,
  onRenameConversation,
}) => {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingMsgText, setEditingMsgText] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const userScrolledUpRef = useRef(false);

  const messages = conversation?.messages ?? [];
  const hasMessages = messages.length > 0;

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  // Reset confirmClear when switching conversations
  useEffect(() => {
    setConfirmClear(false);
    setEditingMsgId(null);
    setEditingTitle(false);
    userScrolledUpRef.current = false;
  }, [conversation?.id]);

  // Smart auto-scroll during streaming and new messages
  useEffect(() => {
    if (!userScrolledUpRef.current) {
      bottomAnchorRef.current?.scrollIntoView({ behavior: isStreaming ? 'auto' : 'smooth' });
    }
  }, [messages.length, messages[messages.length - 1]?.content, isStreaming]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isAway = distanceFromBottom > 140;
    userScrolledUpRef.current = isAway;
    setShowScrollBottom(isAway);
  };

  const scrollToBottom = () => {
    userScrolledUpRef.current = false;
    setShowScrollBottom(false);
    bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedMessageId(msg.id);
      setTimeout(() => setCopiedMessageId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleFilePick = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const nextAttachments: Attachment[] = [];

    for (const file of Array.from(files).slice(0, 4)) {
      if (!file.type.startsWith('image/')) continue;
      if (file.size > 8 * 1024 * 1024) continue;

      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.readAsDataURL(file);
      });

      const commaIdx = dataUrl.indexOf(',');
      if (commaIdx === -1) continue;
      const base64 = dataUrl.slice(commaIdx + 1);

      nextAttachments.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        mimeType: file.type,
        data: base64,
        previewUrl: dataUrl,
      });
    }

    if (nextAttachments.length > 0) {
      setAttachments((prev) => [...prev, ...nextAttachments].slice(0, 4));
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isStreaming) return;
    const trimmed = input.trim();
    if (!trimmed && attachments.length === 0) return;

    userScrolledUpRef.current = false;
    onSendMessage(trimmed, attachments.length > 0 ? attachments : undefined);
    setInput('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const startTitleEdit = () => {
    if (!conversation) return;
    setTitleDraft(conversation.title);
    setEditingTitle(true);
  };

  const saveTitleEdit = () => {
    if (conversation && titleDraft.trim()) {
      onRenameConversation(conversation.id, titleDraft.trim());
    }
    setEditingTitle(false);
  };

  return (
    <div className="relative flex h-full min-w-0 flex-1 flex-col bg-[#050914]">
      {/* Clean 3-zone Top Workspace Bar */}
      <header className="flex h-15 shrink-0 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#060B18]/95 px-4 sm:px-6 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Mobile menu button */}
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-xl text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Desktop expand sidebar button when collapsed */}
          {isSidebarCollapsedDesktop && (
            <button
              type="button"
              onClick={onExpandDesktopSidebar}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Open sidebar"
              aria-label="Open sidebar"
            >
              <PanelLeftOpen className="h-4.5 w-4.5" />
            </button>
          )}

          {/* Active Conversation Title */}
          {conversation && hasMessages ? (
            editingTitle ? (
              <input
                type="text"
                value={titleDraft}
                autoFocus
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={saveTitleEdit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveTitleEdit();
                  if (e.key === 'Escape') setEditingTitle(false);
                }}
                className="w-56 max-w-full rounded-lg border border-cyan-500/50 bg-[#0A1328] px-2.5 py-1 text-sm font-medium text-white focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={startTitleEdit}
                title="Click to rename conversation"
                className="group flex min-w-0 items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-slate-800/50"
              >
                <span className="truncate text-sm font-semibold text-slate-100 max-w-[180px] sm:max-w-[320px]">
                  {conversation.title}
                </span>
                <Pencil className="h-3 w-3 shrink-0 text-slate-500 opacity-0 transition-opacity group-hover:opacity-100" />
              </button>
            )
          ) : (
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100 whitespace-nowrap">
              <span>{conversation?.assistantName || 'NEXORAO Chat'}</span>
            </div>
          )}
        </div>

        {/* Reasoning Depth Segmented Control */}
        <div className="hidden md:flex items-center gap-1 rounded-xl border border-slate-800/90 bg-[#080F22] p-1">
          {(
            [
              { id: 'fast', label: 'Fast' },
              { id: 'balanced', label: 'Balanced' },
              { id: 'deep', label: 'Deep' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onChangeReasoningDepth(mode.id)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                reasoningDepth === mode.id
                  ? 'bg-blue-600/25 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {/* Workspace Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {hasMessages && (
            confirmClear ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-950/30 px-2.5 py-1">
                <span className="hidden sm:inline text-xs text-rose-200 whitespace-nowrap">
                  Clear chat?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearConversation();
                    setConfirmClear(false);
                  }}
                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500 whitespace-nowrap"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={isStreaming}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0A1124] px-3 text-xs font-medium text-slate-300 transition-colors hover:border-slate-700 hover:bg-slate-800/70 hover:text-white disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                title="Clear current conversation"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={onNewChat}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-blue-600/15 px-3 text-xs font-semibold text-cyan-300 transition-colors hover:bg-blue-600/25 hover:text-cyan-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Chat</span>
          </button>
        </div>
      </header>

      {/* Scrollable Message Thread / Welcome Screen */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="relative flex-1 overflow-y-auto px-4 sm:px-6"
      >
        {!hasMessages ? (
          <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center py-10">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-col items-center text-center"
            >
              <NexoraoLogo size="lg" showWordmark={false} />

              <h1 className="mt-6 max-w-xl font-display text-2xl font-bold tracking-tight text-white sm:text-4xl text-balance">
                {conversation?.assistantName
                  ? `${conversation.assistantName} is ready`
                  : 'What can NEXORAO help you solve today?'}
              </h1>

              <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-[15px]">
                {conversation?.assistantName
                  ? 'Ask a tailored question below or pick a starter prompt to begin streaming.'
                  : 'Ask complex technical questions, analyze visuals, draft documents, or explore specialized assistants.'}
              </p>
            </motion.div>

            {/* Mobile Reasoning Selector */}
            <div className="mt-5 flex md:hidden items-center gap-1 rounded-xl border border-slate-800 bg-[#080F22] p-1">
              {(
                [
                  { id: 'fast', label: 'Fast' },
                  { id: 'balanced', label: 'Balanced' },
                  { id: 'deep', label: 'Deep' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeReasoningDepth(mode.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    reasoningDepth === mode.id
                      ? 'bg-blue-600/25 text-cyan-300 border border-cyan-500/30'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {/* Starter Prompt Grid */}
            <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
              {WELCOME_PROMPTS.map((item, idx) => (
                <motion.button
                  key={item.title}
                  type="button"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: 0.05 + idx * 0.04,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  onClick={() => onSendMessage(item.prompt)}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-[#091024] p-4 text-left transition-all hover:border-cyan-500/40 hover:bg-[#0C1630] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <div>
                    <div className="text-xs font-medium text-cyan-400/90">
                      {item.category}
                    </div>
                    <h2 className="mt-1 font-display text-sm font-semibold text-slate-100 group-hover:text-white">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                      {item.prompt}
                    </p>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl py-6 space-y-6">
            {messages.map((msg, index) => {
              const isUser = msg.role === 'user';
              const isLastAssistant =
                !isUser && index === messages.length - 1;
              const isEditingThis = editingMsgId === msg.id;

              if (isUser) {
                return (
                  <div key={msg.id} className="flex flex-col items-end">
                    <div className="group relative max-w-[88%] sm:max-w-[78%]">
                      {isEditingThis ? (
                        <div className="w-full min-w-[260px] sm:min-w-[420px] rounded-2xl border border-cyan-500/40 bg-[#0B1530] p-3">
                          <textarea
                            value={editingMsgText}
                            onChange={(e) => setEditingMsgText(e.target.value)}
                            rows={3}
                            className="w-full resize-none bg-transparent text-sm text-slate-100 focus:outline-none"
                          />
                          <div className="mt-2 flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const trimmed = editingMsgText.trim();
                                if (trimmed) {
                                  onEditUserMessage(msg.id, trimmed);
                                }
                                setEditingMsgId(null);
                              }}
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                            >
                              Save & Resend
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="rounded-2xl rounded-br-md border border-blue-500/25 bg-[#0F1E42] px-4 py-3 text-[15px] leading-relaxed text-slate-100 shadow-sm">
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="mb-2.5 flex flex-wrap gap-2">
                                {msg.attachments.map((att) => (
                                  <img
                                    key={att.id}
                                    src={att.previewUrl}
                                    alt={att.name}
                                    referrerPolicy="no-referrer"
                                    className="max-h-44 rounded-xl border border-slate-700/60 object-cover"
                                  />
                                ))}
                              </div>
                            )}
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                          </div>

                          <div className="mt-1.5 flex items-center justify-end gap-2 text-[11px] text-slate-500 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                            {!isStreaming && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMsgId(msg.id);
                                  setEditingMsgText(msg.content);
                                }}
                                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>Edit</span>
                              </button>
                            )}
                            <span className="font-mono tabular-nums">
                              {formatTime(msg.createdAt)}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              }

              // Assistant Message
              return (
                <div key={msg.id} className="group flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    <NexoraoLogo size="sm" showWordmark={false} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex items-center gap-2 text-xs text-slate-400">
                      <span className="font-display font-semibold text-slate-200">
                        NEXORAO AI
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatTime(msg.createdAt)}
                      </span>
                    </div>

                    {msg.error ? (
                      <div className="rounded-2xl border border-rose-500/35 bg-rose-950/25 p-4 text-sm text-rose-200">
                        <p>{msg.error}</p>
                        <button
                          type="button"
                          onClick={() => onRegenerateMessage(msg.id)}
                          disabled={isStreaming}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600/80 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:opacity-50"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Retry Response</span>
                        </button>
                      </div>
                    ) : msg.content ? (
                      <MarkdownRenderer content={msg.content} />
                    ) : (
                      isStreaming &&
                      isLastAssistant && (
                        <div className="flex items-center gap-2 py-2 text-xs text-cyan-300/90">
                          <span className="inline-block h-1.5 w-16 overflow-hidden rounded-full bg-slate-800">
                            <span className="block h-full w-1/2 animate-[shimmer_1.1s_infinite_ease-in-out] rounded-full bg-gradient-to-r from-blue-500 to-cyan-400" />
                          </span>
                          <span>Thinking...</span>
                        </div>
                      )
                    )}

                    {/* Assistant message toolbar */}
                    {msg.content && !(isStreaming && isLastAssistant) && (
                      <div className="mt-2.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                        >
                          {copiedMessageId === msg.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-cyan-400" />
                              <span className="text-cyan-300">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onRegenerateMessage(msg.id)}
                          disabled={isStreaming}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-slate-100 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Regenerate</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={bottomAnchorRef} className="h-4" />
          </div>
        )}

        {/* Jump to bottom button for long conversations */}
        {showScrollBottom && hasMessages && (
          <div className="sticky bottom-4 flex justify-center pointer-events-none">
            <button
              type="button"
              onClick={scrollToBottom}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#0A1328]/95 px-3.5 py-2 text-xs font-medium text-slate-200 shadow-lg backdrop-blur-md transition-all hover:border-cyan-500/50 hover:text-white"
            >
              <ArrowDown className="h-3.5 w-3.5 text-cyan-400" />
              <span>Scroll to latest</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom Message Composer */}
      <div className="shrink-0 bg-gradient-to-t from-[#050914] via-[#050914] to-transparent px-4 pt-2 pb-4 sm:px-6">
        <form
          onSubmit={handleSubmit}
          className="mx-auto max-w-3xl rounded-2xl border border-slate-800/90 bg-[#091125] p-2.5 shadow-xl shadow-black/40 transition-colors focus-within:border-cyan-500/45"
        >
          {/* Pending Image Attachments */}
          {attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2 px-1.5 pt-1">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="relative group overflow-hidden rounded-xl border border-slate-700/80 bg-[#050914]"
                >
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                    }
                    className="absolute right-1 top-1 rounded-full bg-black/75 p-1 text-slate-200 hover:bg-rose-600 hover:text-white"
                    aria-label={`Remove ${att.name}`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                handleFilePick(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isStreaming}
              title="Attach image"
              aria-label="Attach image"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-cyan-300 disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <ImagePlus className="h-5 w-5" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                conversation?.assistantName
                  ? `Message ${conversation.assistantName}...`
                  : 'Message NEXORAO AI...'
              }
              className="max-h-[200px] min-h-[40px] flex-1 resize-none bg-transparent py-2 text-[15px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                title="Stop generating"
                aria-label="Stop response generation"
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 whitespace-nowrap"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() && attachments.length === 0}
                title="Send message (Enter)"
                aria-label="Send message"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-950/50 transition-all hover:from-blue-500 hover:to-cyan-400 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <ArrowUp className="h-4.5 w-4.5" />
              </button>
            )}
          </div>
        </form>

        <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-slate-500">
          Press Enter to send · Shift+Enter for new line · NEXORAO AI can make mistakes, verify important facts.
        </p>
      </div>
    </div>
  );
};

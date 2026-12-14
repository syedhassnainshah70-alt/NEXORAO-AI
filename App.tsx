import { useCallback, useEffect, useRef, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { ChatView } from './components/ChatView';
import { ExploreView } from './components/ExploreView';
import { ImageStudioView } from './components/ImageStudioView';
import {
  Attachment,
  ChatMessage,
  Conversation,
  ExploreAssistant,
  GeneratedVisual,
  ReasoningDepth,
  SidebarView,
} from './types/chat';

const STORAGE_CONVERSATIONS_KEY = 'nexorao_conversations_v1';
const STORAGE_VISUALS_KEY = 'nexorao_visuals_v1';
const STORAGE_REASONING_KEY = 'nexorao_reasoning_v1';

function createEmptyConversation(assistant?: ExploreAssistant): Conversation {
  const now = Date.now();
  return {
    id: `conv-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: assistant ? assistant.name : 'New Conversation',
    messages: [],
    createdAt: now,
    updatedAt: now,
    pinned: false,
    assistantId: assistant?.id,
    assistantName: assistant?.name,
    systemInstruction: assistant?.systemInstruction,
  };
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadVisuals(): GeneratedVisual[] {
  try {
    const raw = localStorage.getItem(STORAGE_VISUALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const existing = loadConversations();
    return existing.length > 0 ? existing : [createEmptyConversation()];
  });

  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const existing = loadConversations();
    return existing[0]?.id ?? null;
  });

  const [visuals, setVisuals] = useState<GeneratedVisual[]>(() => loadVisuals());
  const [activeView, setActiveView] = useState<SidebarView>('chat');
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsedDesktop, setIsSidebarCollapsedDesktop] = useState(false);
  const [reasoningDepth, setReasoningDepth] = useState<ReasoningDepth>(() => {
    const saved = localStorage.getItem(STORAGE_REASONING_KEY);
    return saved === 'fast' || saved === 'deep' ? saved : 'balanced';
  });
  const [isStreaming, setIsStreaming] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  // Ensure activeConversationId always points to an existing conversation
  useEffect(() => {
    if (conversations.length === 0) {
      const fresh = createEmptyConversation();
      setConversations([fresh]);
      setActiveConversationId(fresh.id);
    } else if (!activeConversationId || !conversations.some((c) => c.id === activeConversationId)) {
      setActiveConversationId(conversations[0].id);
    }
  }, [conversations, activeConversationId]);

  // Persist conversations
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONVERSATIONS_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore storage quota errors
    }
  }, [conversations]);

  // Persist visuals
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VISUALS_KEY, JSON.stringify(visuals));
    } catch {
      // Ignore storage quota errors
    }
  }, [visuals]);

  // Persist reasoning depth
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REASONING_KEY, reasoningDepth);
    } catch {
      // Ignore storage errors
    }
  }, [reasoningDepth]);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? conversations[0] ?? null;

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
  }, []);

  const generateAutoTitle = useCallback(async (conversationId: string, firstPrompt: string) => {
    try {
      const res = await fetch('/api/chat/title', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: firstPrompt }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.title) {
        setConversations((prev) =>
          prev.map((c) => (c.id === conversationId ? { ...c, title: data.title } : c))
        );
      }
    } catch {
      // Fallback title already set from prompt snippet
    }
  }, []);

  const streamCompletion = useCallback(
    async (
      conversationId: string,
      historyMessages: ChatMessage[],
      assistantMessageId: string,
      systemInstruction?: string
    ) => {
      stopStreaming();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      try {
        const payloadMessages = historyMessages.map((m) => ({
          role: m.role,
          content: m.content,
          attachments: m.attachments?.map((a) => ({
            mimeType: a.mimeType,
            data: a.data,
          })),
        }));

        const response = await fetch('/api/chat/stream', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: payloadMessages,
            reasoningDepth,
            systemInstruction,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          let errMsg = `Request failed (${response.status})`;
          try {
            const errJson = await response.json();
            if (errJson.error) errMsg = errJson.error;
          } catch {
            // Keep generic error
          }
          throw new Error(errMsg);
        }

        if (!response.body) {
          throw new Error('Streaming response body unavailable.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulatedText = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() ?? '';

          for (const block of lines) {
            const line = block.trim();
            if (!line.startsWith('data:')) continue;
            const jsonText = line.slice(5).trim();
            if (!jsonText) continue;

            const event = JSON.parse(jsonText) as {
              type: 'delta' | 'done' | 'error';
              text?: string;
              error?: string;
            };

            if (event.type === 'delta' && event.text) {
              accumulatedText += event.text;
              const snapshot = accumulatedText;
              setConversations((prev) =>
                prev.map((conv) => {
                  if (conv.id !== conversationId) return conv;
                  return {
                    ...conv,
                    updatedAt: Date.now(),
                    messages: conv.messages.map((m) =>
                      m.id === assistantMessageId ? { ...m, content: snapshot } : m
                    ),
                  };
                })
              );
            } else if (event.type === 'error') {
              throw new Error(event.error || 'Streaming error occurred.');
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          // Keep partial response when user clicks Stop
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Unable to reach Gemini API.';
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== conversationId) return conv;
            return {
              ...conv,
              messages: conv.messages.map((m) =>
                m.id === assistantMessageId ? { ...m, error: message } : m
              ),
            };
          })
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [reasoningDepth, stopStreaming]
  );

  const handleNewChat = useCallback(() => {
    stopStreaming();
    // Reuse an existing empty default chat if already active
    if (
      activeConversation &&
      activeConversation.messages.length === 0 &&
      !activeConversation.assistantId
    ) {
      setActiveView('chat');
      return;
    }
    const fresh = createEmptyConversation();
    setConversations((prev) => [fresh, ...prev]);
    setActiveConversationId(fresh.id);
    setActiveView('chat');
  }, [activeConversation, stopStreaming]);

  const handleSendMessage = useCallback(
    async (text: string, attachments?: Attachment[]) => {
      if (!activeConversation || isStreaming) return;

      const convId = activeConversation.id;
      const now = Date.now();
      const userMessage: ChatMessage = {
        id: `msg-u-${now}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: text,
        createdAt: now,
        attachments,
      };
      const assistantMessage: ChatMessage = {
        id: `msg-a-${now + 1}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content: '',
        createdAt: now + 1,
        reasoningDepth,
      };

      const isFirstMessage = activeConversation.messages.length === 0;
      const fallbackTitle =
        text.trim().slice(0, 42) + (text.trim().length > 42 ? '…' : '') ||
        'Image Query';
      const updatedHistory = [...activeConversation.messages, userMessage];

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== convId) return conv;
          return {
            ...conv,
            title: isFirstMessage && !conv.assistantId ? fallbackTitle : conv.title,
            updatedAt: now,
            messages: [...updatedHistory, assistantMessage],
          };
        })
      );

      if (isFirstMessage && text.trim()) {
        void generateAutoTitle(convId, text.trim());
      }

      await streamCompletion(
        convId,
        updatedHistory,
        assistantMessage.id,
        activeConversation.systemInstruction
      );
    },
    [activeConversation, generateAutoTitle, isStreaming, reasoningDepth, streamCompletion]
  );

  const handleRegenerateMessage = useCallback(
    async (assistantMessageId: string) => {
      if (!activeConversation || isStreaming) return;
      const idx = activeConversation.messages.findIndex(
        (m) => m.id === assistantMessageId
      );
      if (idx <= 0) return;

      const historyUpToPrompt = activeConversation.messages.slice(0, idx);
      const refreshedAssistant: ChatMessage = {
        id: `msg-a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content: '',
        createdAt: Date.now(),
        reasoningDepth,
      };

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== activeConversation.id) return conv;
          return {
            ...conv,
            updatedAt: Date.now(),
            messages: [...historyUpToPrompt, refreshedAssistant],
          };
        })
      );

      await streamCompletion(
        activeConversation.id,
        historyUpToPrompt,
        refreshedAssistant.id,
        activeConversation.systemInstruction
      );
    },
    [activeConversation, isStreaming, reasoningDepth, streamCompletion]
  );

  const handleEditUserMessage = useCallback(
    async (userMessageId: string, newText: string) => {
      if (!activeConversation || isStreaming) return;
      const idx = activeConversation.messages.findIndex(
        (m) => m.id === userMessageId
      );
      if (idx === -1) return;

      const editedUser: ChatMessage = {
        ...activeConversation.messages[idx],
        content: newText,
        createdAt: Date.now(),
      };
      const truncatedHistory = [
        ...activeConversation.messages.slice(0, idx),
        editedUser,
      ];
      const freshAssistant: ChatMessage = {
        id: `msg-a-${Date.now() + 1}-${Math.random().toString(36).slice(2, 6)}`,
        role: 'assistant',
        content: '',
        createdAt: Date.now() + 1,
        reasoningDepth,
      };

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== activeConversation.id) return conv;
          return {
            ...conv,
            updatedAt: Date.now(),
            messages: [...truncatedHistory, freshAssistant],
          };
        })
      );

      await streamCompletion(
        activeConversation.id,
        truncatedHistory,
        freshAssistant.id,
        activeConversation.systemInstruction
      );
    },
    [activeConversation, isStreaming, reasoningDepth, streamCompletion]
  );

  const handleClearConversation = useCallback(() => {
    if (!activeConversation) return;
    stopStreaming();
    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== activeConversation.id) return conv;
        return {
          ...conv,
          title: conv.assistantName || 'New Conversation',
          updatedAt: Date.now(),
          messages: [],
        };
      })
    );
  }, [activeConversation, stopStreaming]);

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === activeConversationId) {
        stopStreaming();
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
    },
    [activeConversationId, stopStreaming]
  );

  const handleRenameConversation = useCallback((id: string, title: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c))
    );
  }, []);

  const handleTogglePinConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
    );
  }, []);

  const handleClearAllHistory = useCallback(() => {
    stopStreaming();
    const fresh = createEmptyConversation();
    setConversations([fresh]);
    setActiveConversationId(fresh.id);
    setActiveView('chat');
  }, [stopStreaming]);

  const handleLaunchAssistant = useCallback(
    async (assistant: ExploreAssistant, starterPrompt?: string) => {
      stopStreaming();
      const conv = createEmptyConversation(assistant);

      if (!starterPrompt) {
        setConversations((prev) => [conv, ...prev]);
        setActiveConversationId(conv.id);
        setActiveView('chat');
        return;
      }

      const now = Date.now();
      const userMsg: ChatMessage = {
        id: `msg-u-${now}`,
        role: 'user',
        content: starterPrompt,
        createdAt: now,
      };
      const assistantMsg: ChatMessage = {
        id: `msg-a-${now + 1}`,
        role: 'assistant',
        content: '',
        createdAt: now + 1,
        reasoningDepth,
      };

      const populatedConv: Conversation = {
        ...conv,
        title: `${assistant.name}: ${starterPrompt.slice(0, 28)}…`,
        messages: [userMsg, assistantMsg],
      };

      setConversations((prev) => [populatedConv, ...prev]);
      setActiveConversationId(populatedConv.id);
      setActiveView('chat');

      await streamCompletion(
        populatedConv.id,
        [userMsg],
        assistantMsg.id,
        assistant.systemInstruction
      );
    },
    [reasoningDepth, stopStreaming, streamCompletion]
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#050914] text-slate-100">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversation?.id ?? null}
        activeView={activeView}
        isOpenMobile={isMobileSidebarOpen}
        isCollapsedDesktop={isSidebarCollapsedDesktop}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectView={setActiveView}
        onSelectConversation={(id) => {
          if (id !== activeConversationId) {
            stopStreaming();
            setActiveConversationId(id);
          }
        }}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
        onRenameConversation={handleRenameConversation}
        onTogglePinConversation={handleTogglePinConversation}
        onClearAllHistory={handleClearAllHistory}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onToggleCollapseDesktop={() => setIsSidebarCollapsedDesktop((prev) => !prev)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        {activeView === 'chat' && (
          <ChatView
            conversation={activeConversation}
            isStreaming={isStreaming}
            reasoningDepth={reasoningDepth}
            isSidebarCollapsedDesktop={isSidebarCollapsedDesktop}
            onChangeReasoningDepth={setReasoningDepth}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            onExpandDesktopSidebar={() => setIsSidebarCollapsedDesktop(false)}
            onSendMessage={handleSendMessage}
            onStopStreaming={stopStreaming}
            onRegenerateMessage={handleRegenerateMessage}
            onEditUserMessage={handleEditUserMessage}
            onClearConversation={handleClearConversation}
            onNewChat={handleNewChat}
            onRenameConversation={handleRenameConversation}
          />
        )}

        {activeView === 'explore' && (
          <ExploreView
            isSidebarCollapsedDesktop={isSidebarCollapsedDesktop}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            onExpandDesktopSidebar={() => setIsSidebarCollapsedDesktop(false)}
            onLaunchAssistant={handleLaunchAssistant}
          />
        )}

        {activeView === 'images' && (
          <ImageStudioView
            visuals={visuals}
            isSidebarCollapsedDesktop={isSidebarCollapsedDesktop}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
            onExpandDesktopSidebar={() => setIsSidebarCollapsedDesktop(false)}
            onAddVisual={(v) => setVisuals((prev) => [v, ...prev])}
            onDeleteVisual={(id) =>
              setVisuals((prev) => prev.filter((item) => item.id !== id))
            }
          />
        )}
      </main>
    </div>
  );
}

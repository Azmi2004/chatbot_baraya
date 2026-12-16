import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import { ChatComposer } from './components/ChatComposer';
import { MessageList } from './components/MessageList';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { extractImagePrompt } from './utils/imageIntent';
import { splitDataUrl } from './utils/imageUpload';
import type {
  BasaStyle,
  ChatMessage,
  ChatMode,
  Conversation,
  StarterPrompt,
  UploadedImageAttachment,
} from './types/chat';

interface ApiChatMessage {
  role: 'user' | 'model';
  text: string;
  image?: {
    mimeType: string;
    data: string;
  };
}

function buildApiMessage(msg: Pick<ChatMessage, 'role' | 'text' | 'imageUrl'>): ApiChatMessage {
  if (msg.role === 'user' && msg.imageUrl?.startsWith('data:')) {
    const parsed = splitDataUrl(msg.imageUrl);
    if (parsed) {
      return {
        role: msg.role,
        text: msg.text,
        image: parsed,
      };
    }
  }
  return {
    role: msg.role,
    text: msg.text,
  };
}

const STORAGE_KEYS = {
  CONVERSATIONS: 'baraya_conversations_v1',
  ACTIVE_ID: 'baraya_active_chat_v1',
  THEME: 'baraya_theme_v1',
  BASA_STYLE: 'baraya_basa_style_v1',
};

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function buildConversationTitle(prompt: string): string {
  const cleaned = prompt.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 46) {
    return cleaned;
  }
  return `${cleaned.slice(0, 44).trim()}…`;
}

function loadInitialConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as Conversation[]).map((conv) => ({
      ...conv,
      messages: Array.isArray(conv.messages)
        ? conv.messages.map((m) =>
            m.role === 'model' && !m.isError && m.text.trim().length === 0 && !m.imageUrl
              ? {
                  ...m,
                  text: 'Waleran sateuacanna kaganggu. Mangga pencét tombol di handap pikeun nyobian deui.',
                  isError: true,
                  isGeneratingImage: false,
                }
              : { ...m, isGeneratingImage: false }
          )
        : [],
    }));
  } catch {
    return [];
  }
}

function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

function loadInitialBasaStyle(): BasaStyle {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.BASA_STYLE);
    if (saved === 'loma' || saved === 'lemes') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'loma';
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(loadInitialConversations);
  const [activeId, setActiveId] = useState<string | null>(() => {
    try {
      const savedId = localStorage.getItem(STORAGE_KEYS.ACTIVE_ID);
      if (!savedId) return null;
      const exists = loadInitialConversations().some((c) => c.id === savedId);
      return exists ? savedId : null;
    } catch {
      return null;
    }
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(loadInitialTheme);
  const [basaStyle, setBasaStyle] = useState<BasaStyle>(loadInitialBasaStyle);
  const [chatMode, setChatMode] = useState<ChatMode>('chat');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  // Sync theme to document root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  // Persist conversations (strip older base64 images if localStorage quota is exceeded)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));
    } catch {
      try {
        let keptLatestImage = false;
        const compacted = conversations.map((conv) => ({
          ...conv,
          messages: conv.messages.map((m) => {
            if (!m.imageUrl) return m;
            if (!keptLatestImage) {
              keptLatestImage = true;
              return m;
            }
            const { imageUrl: _omitted, ...rest } = m;
            return rest;
          }),
        }));
        localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(compacted));
      } catch {
        try {
          const textOnly = conversations.map((conv) => ({
            ...conv,
            messages: conv.messages.map(({ imageUrl: _omitted, ...rest }) => rest),
          }));
          localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(textOnly));
        } catch {
          // Ignore storage error
        }
      }
    }
  }, [conversations]);

  // Persist activeId
  useEffect(() => {
    try {
      if (activeId) {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_ID, activeId);
      } else {
        localStorage.removeItem(STORAGE_KEYS.ACTIVE_ID);
      }
    } catch {
      // Ignore storage error
    }
  }, [activeId]);

  // Persist basaStyle
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.BASA_STYLE, basaStyle);
    } catch {
      // Ignore storage error
    }
  }, [basaStyle]);

  const streamReply = useCallback(
    async (
      convId: string,
      historyForApi: ApiChatMessage[],
      assistantMsgId: string,
      requestBasaStyle: BasaStyle,
      requestMode: ChatMode
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      let accumulated = '';
      let hadError = false;
      let timedOut = false;

      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 45000);

      const updateAssistantMessage = (
        text: string,
        isError = false,
        errorDetail?: string
      ) => {
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== convId) return conv;
            return {
              ...conv,
              updatedAt: Date.now(),
              messages: conv.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, text, isError, errorDetail } : m
              ),
            };
          })
        );
      };

      const processSseEvent = (eventBlock: string) => {
        const lines = eventBlock.split(/\r?\n/);
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const payloadRaw = line.slice(5).trim();
          if (!payloadRaw) continue;

          try {
            const payload = JSON.parse(payloadRaw) as {
              type: 'chunk' | 'done' | 'error';
              text?: string;
              message?: string;
              detail?: string;
              status?: number;
            };

            if (payload.type === 'chunk' && payload.text) {
              accumulated += payload.text;
              updateAssistantMessage(accumulated, false);
            } else if (payload.type === 'error') {
              hadError = true;
              const detailParts = [
                payload.status ? `HTTP ${payload.status}` : null,
                payload.detail,
              ].filter(Boolean);
              updateAssistantMessage(
                payload.message || 'Hapunten, aya gangguan nalika ngolah jawaban.',
                true,
                detailParts.length > 0 ? detailParts.join(' — ') : undefined
              );
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      };

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyForApi,
            basaStyle: requestBasaStyle,
            mode: requestMode,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let errMsg = 'Hapunten, aya gangguan nalika nyambung ka server.';
          let errDetail = `HTTP ${res.status} ${res.statusText}`.trim();
          try {
            const errJson = (await res.json()) as { error?: string; detail?: string };
            if (errJson.error) errMsg = errJson.error;
            if (errJson.detail) errDetail = `${errDetail} — ${errJson.detail}`;
          } catch {
            // Keep default message
          }
          hadError = true;
          updateAssistantMessage(errMsg, true, errDetail);
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          hadError = true;
          updateAssistantMessage('Stream teu sayogi ti server.', true, 'ReadableStream null');
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() ?? '';

          for (const event of events) {
            processSseEvent(event);
          }
        }

        if (buffer.trim().length > 0) {
          processSseEvent(buffer);
        }

        if (!hadError && accumulated.trim().length === 0) {
          updateAssistantMessage(
            'Hapunten, Baraya teu acan nampi jawaban. Mangga cobian deui.',
            true,
            'Server nutup sambungan tanpa ngirim téks jawaban.'
          );
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (timedOut) {
            updateAssistantMessage(
              'Waktu ngantosan jawaban kalangkung lila (timeout). Mangga cobian deui.',
              true,
              'Request timeout saatos 45 detik.'
            );
          } else if (accumulated.trim().length === 0) {
            // Remove empty user-aborted placeholder
            setConversations((prev) =>
              prev.map((conv) =>
                conv.id === convId
                  ? {
                      ...conv,
                      messages: conv.messages.filter((m) => m.id !== assistantMsgId),
                    }
                  : conv
              )
            );
          }
        } else {
          const rawErr = err instanceof Error ? err.message : String(err);
          updateAssistantMessage(
            'Sambungan ka server kaganggu. Mangga pariksa jaringan lajeng cobian deui.',
            true,
            rawErr
          );
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    []
  );

  const generateImageReply = useCallback(
    async (
      convId: string,
      imagePrompt: string,
      userRequest: string,
      assistantMsgId: string,
      requestBasaStyle: BasaStyle
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsStreaming(true);

      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 60000);

      const updateAssistantMessage = (patch: Partial<ChatMessage>) => {
        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== convId) return conv;
            return {
              ...conv,
              updatedAt: Date.now(),
              messages: conv.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, ...patch } : m
              ),
            };
          })
        );
      };

      try {
        const res = await fetch('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: imagePrompt,
            userRequest,
            basaStyle: requestBasaStyle,
          }),
          signal: controller.signal,
        });

        const payload = (await res.json().catch(() => ({}))) as {
          imageUrl?: string;
          replyText?: string;
          sourceLabel?: string;
          sourceUrl?: string;
          error?: string;
          detail?: string;
        };

        if (!res.ok || !payload.imageUrl) {
          const errMsg =
            payload.error || 'Hapunten, aya gangguan nalika ngadamel gambar.';
          const errDetail = [
            `HTTP ${res.status}`,
            payload.detail,
          ]
            .filter(Boolean)
            .join(' — ');
          updateAssistantMessage({
            text: errMsg,
            isError: true,
            errorDetail: errDetail,
            isGeneratingImage: false,
          });
          return;
        }

        updateAssistantMessage({
          text:
            payload.replyText ||
            `Mangga, Baraya! Ieu gambar **${imagePrompt}** anu parantos disayogikeun ku abdi.`,
          imageUrl: payload.imageUrl,
          imagePrompt,
          imageSourceLabel: payload.sourceLabel,
          imageSourceUrl: payload.sourceUrl,
          isGeneratingImage: false,
          isError: false,
          errorDetail: undefined,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          if (timedOut) {
            updateAssistantMessage({
              text: 'Waktu ngadamel gambar kalangkung lila (timeout). Mangga cobian deui.',
              isError: true,
              errorDetail: 'Image generation timeout saatos 60 detik.',
              isGeneratingImage: false,
            });
          } else {
            setConversations((prev) =>
              prev.map((conv) =>
                conv.id === convId
                  ? {
                      ...conv,
                      messages: conv.messages.filter((m) => m.id !== assistantMsgId),
                    }
                  : conv
              )
            );
          }
        } else {
          const rawErr = err instanceof Error ? err.message : String(err);
          updateAssistantMessage({
            text: 'Sambungan ka server kaganggu nalika ngadamel gambar. Mangga cobian deui.',
            isError: true,
            errorDetail: rawErr,
            isGeneratingImage: false,
          });
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    []
  );

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const sendMessage = useCallback(
    (text: string, attachment?: UploadedImageAttachment) => {
      if (isStreaming) return;
      const trimmed = text.trim();
      if (!trimmed && !attachment) return;
      stopSpeech();

      const activeStyle = basaStyle;
      const activeMode = chatMode;
      const hasAttachment = Boolean(attachment);
      const imageIntent =
        activeMode === 'chat' && !hasAttachment
          ? extractImagePrompt(trimmed)
          : { isImageRequest: false, imagePrompt: '' };
      const now = Date.now();
      const userMsg: ChatMessage = {
        id: createId(),
        role: 'user',
        text: trimmed,
        mode: activeMode,
        basaStyle: activeStyle,
        imageUrl: attachment?.dataUrl,
        imageMimeType: attachment?.mimeType,
        timestamp: now,
      };
      const assistantMsg: ChatMessage = {
        id: createId(),
        role: 'model',
        text: '',
        mode: activeMode,
        basaStyle: activeStyle,
        isGeneratingImage: imageIntent.isImageRequest,
        imagePrompt: imageIntent.isImageRequest ? imageIntent.imagePrompt : undefined,
        timestamp: now + 1,
      };

      if (!activeConversation) {
        const newConvId = createId();
        const newConv: Conversation = {
          id: newConvId,
          title: buildConversationTitle(trimmed || 'Analisis Gambar'),
          messages: [userMsg, assistantMsg],
          createdAt: now,
          updatedAt: now,
        };
        setConversations((prev) => [newConv, ...prev]);
        setActiveId(newConvId);

        if (imageIntent.isImageRequest) {
          void generateImageReply(
            newConvId,
            imageIntent.imagePrompt,
            trimmed,
            assistantMsg.id,
            activeStyle
          );
        } else {
          void streamReply(
            newConvId,
            [buildApiMessage(userMsg)],
            assistantMsg.id,
            activeStyle,
            activeMode
          );
        }
      } else {
        const existingId = activeConversation.id;
        const historyForApi: ApiChatMessage[] = [
          ...activeConversation.messages
            .filter((m) => !m.isError && (m.text.trim().length > 0 || Boolean(m.imageUrl)))
            .map((m) => buildApiMessage(m)),
          buildApiMessage(userMsg),
        ];

        setConversations((prev) => {
          const updated = prev.map((conv) =>
            conv.id === existingId
              ? {
                  ...conv,
                  updatedAt: now,
                  messages: [...conv.messages, userMsg, assistantMsg],
                }
              : conv
          );
          return [...updated].sort((a, b) => b.updatedAt - a.updatedAt);
        });

        if (imageIntent.isImageRequest) {
          void generateImageReply(
            existingId,
            imageIntent.imagePrompt,
            trimmed,
            assistantMsg.id,
            activeStyle
          );
        } else {
          void streamReply(existingId, historyForApi, assistantMsg.id, activeStyle, activeMode);
        }
      }
    },
    [
      activeConversation,
      basaStyle,
      chatMode,
      generateImageReply,
      isStreaming,
      stopSpeech,
      streamReply,
    ]
  );

  const handleSelectStarter = useCallback(
    (starter: StarterPrompt) => {
      sendMessage(starter.prompt);
    },
    [sendMessage]
  );

  const handleRegenerateOrRetry = useCallback(() => {
    if (!activeConversation || isStreaming) return;
    stopSpeech();
    const msgs = activeConversation.messages;
    if (msgs.length === 0) return;

    let lastUserIdx = -1;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx === -1) return;

    const lastUserMsg = msgs[lastUserIdx];
    const lastUserText = lastUserMsg.text;
    const targetMode: ChatMode = lastUserMsg.mode ?? chatMode;
    const targetStyle: BasaStyle = lastUserMsg.basaStyle ?? basaStyle;
    const hasUploadedImage = Boolean(lastUserMsg.imageUrl?.startsWith('data:'));
    const imageIntent =
      targetMode === 'chat' && !hasUploadedImage
        ? extractImagePrompt(lastUserText)
        : { isImageRequest: false, imagePrompt: '' };

    const keptMessages = msgs.slice(0, lastUserIdx + 1);
    const historyForApi: ApiChatMessage[] = keptMessages
      .filter((m) => !m.isError && (m.text.trim().length > 0 || Boolean(m.imageUrl)))
      .map((m) => buildApiMessage(m));

    const newAssistantMsg: ChatMessage = {
      id: createId(),
      role: 'model',
      text: '',
      mode: targetMode,
      basaStyle: targetStyle,
      isGeneratingImage: imageIntent.isImageRequest,
      imagePrompt: imageIntent.isImageRequest ? imageIntent.imagePrompt : undefined,
      timestamp: Date.now(),
    };

    const convId = activeConversation.id;
    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === convId
          ? {
              ...conv,
              updatedAt: Date.now(),
              messages: [...keptMessages, newAssistantMsg],
            }
          : conv
      )
    );

    if (imageIntent.isImageRequest) {
      void generateImageReply(
        convId,
        imageIntent.imagePrompt,
        lastUserText,
        newAssistantMsg.id,
        targetStyle
      );
    } else {
      void streamReply(convId, historyForApi, newAssistantMsg.id, targetStyle, targetMode);
    }
  }, [
    activeConversation,
    basaStyle,
    chatMode,
    generateImageReply,
    isStreaming,
    stopSpeech,
    streamReply,
  ]);

  const handleStopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const handleNewChat = useCallback(() => {
    abortControllerRef.current?.abort();
    stopSpeech();
    setIsStreaming(false);
    setChatMode('chat');
    setActiveId(null);
  }, [stopSpeech]);

  const handleSelectConversation = useCallback(
    (id: string) => {
      if (id === activeId) return;
      abortControllerRef.current?.abort();
      stopSpeech();
      setIsStreaming(false);
      setActiveId(id);
    },
    [activeId, stopSpeech]
  );

  const handleDeleteConversation = useCallback(
    (id: string) => {
      if (id === activeId) {
        abortControllerRef.current?.abort();
        stopSpeech();
        setIsStreaming(false);
        setActiveId(null);
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
    },
    [activeId, stopSpeech]
  );

  const handleClearAll = useCallback(() => {
    abortControllerRef.current?.abort();
    stopSpeech();
    setIsStreaming(false);
    setConversations([]);
    setActiveId(null);
  }, [stopSpeech]);

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar History */}
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        isOpenMobile={isMobileSidebarOpen}
        theme={theme}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onNewChat={handleNewChat}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={handleDeleteConversation}
        onClearAll={handleClearAll}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      {/* Main Chat Workspace */}
      <main className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar */}
        <header className="h-14 shrink-0 px-3 sm:px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 sm:gap-4 bg-white dark:bg-slate-950">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Buka riwayat obrolan"
              className="md:hidden inline-flex items-center justify-center w-9 h-9 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
            >
              Baraya
            </button>

            {activeConversation && (
              <div className="hidden lg:flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 min-w-0">
                <span aria-hidden="true">/</span>
                <span className="truncate max-w-[260px] text-slate-600 dark:text-slate-300 font-medium">
                  {activeConversation.title}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Undak-Usuk Basa Switcher: Loma & Lemes */}
            <div
              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-0.5"
              role="group"
              aria-label="Pilih undak-usuk basa"
            >
              <button
                type="button"
                onClick={() => setBasaStyle('loma')}
                aria-pressed={basaStyle === 'loma'}
                title="Basa Loma (Santai & Akrab)"
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  basaStyle === 'loma'
                    ? 'bg-teal-700 dark:bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Loma
              </button>
              <button
                type="button"
                onClick={() => setBasaStyle('lemes')}
                aria-pressed={basaStyle === 'lemes'}
                title="Basa Lemes (Halus & Sopan)"
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  basaStyle === 'lemes'
                    ? 'bg-teal-700 dark:bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Lemes
              </button>
            </div>

            <PWAInstallButton />

            {activeConversation && (
              <button
                type="button"
                onClick={handleNewChat}
                aria-label="Obrolan anyar"
                className="md:hidden inline-flex items-center gap-1 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">Anyar</span>
              </button>
            )}
          </div>
        </header>

        <OfflineIndicator />

        {/* Chat Content Viewport */}
        {!activeConversation ? (
          <WelcomeScreen
            basaStyle={basaStyle}
            onSelectStarter={handleSelectStarter}
            onActivateCekBasa={() => setChatMode('cek_basa')}
          />
        ) : (
          <MessageList
            messages={activeConversation.messages}
            isStreaming={isStreaming}
            onRegenerate={handleRegenerateOrRetry}
            onRetryLast={handleRegenerateOrRetry}
          />
        )}

        {/* Bottom Chat Composer */}
        <ChatComposer
          isStreaming={isStreaming}
          basaStyle={basaStyle}
          chatMode={chatMode}
          onChangeChatMode={setChatMode}
          onSend={sendMessage}
          onStop={handleStopStreaming}
        />
      </main>
    </div>
  );
}

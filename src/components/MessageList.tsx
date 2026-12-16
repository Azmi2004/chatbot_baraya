import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Languages,
  Loader2,
  Maximize2,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ChatMessage } from '../types/chat';
import { toAksaraSunda } from '../utils/aksaraSunda';
import { BrandEmblem } from './BrandEmblem';
import { MarkdownContent } from './MarkdownContent';

interface MessageListProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  onRegenerate: () => void;
  onRetryLast: () => void;
}

function formatMessageTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildWhatsAppShareUrl(text: string, imageUrl?: string): string {
  const cleaned = text
    .replace(/\*\*([^*]+)\*\*/g, '*$1*')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();
  const shareParts = [cleaned];
  if (imageUrl && imageUrl.startsWith('http')) {
    shareParts.push(`Gambar: ${imageUrl}`);
  }
  shareParts.push('— Baraya (Chatbot Basa Sunda)');
  return `https://wa.me/?text=${encodeURIComponent(shareParts.filter(Boolean).join('\n\n'))}`;
}

function pickFallbackMaleVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const idVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('id') || v.lang.toLowerCase().startsWith('su'));
  const maleMatch = idVoices.find((v) => /male|pria|ardhi|damayanti|andika|bagus|rudi/i.test(v.name) && !/damayanti|gadis/i.test(v.name));
  if (maleMatch) return maleMatch;
  return idVoices[0] ?? null;
}

export function MessageList({
  messages,
  isStreaming,
  onRegenerate,
  onRetryLast,
}: MessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());

  const [autoFollow, setAutoFollow] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAksaraId, setCopiedAksaraId] = useState<string | null>(null);
  const [openAksaraIds, setOpenAksaraIds] = useState<Record<string, boolean>>({});
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; alt: string } | null>(null);

  const supportsSpeechFallback =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const stopAllAudio = () => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (supportsSpeechFallback) {
      window.speechSynthesis.cancel();
    }
    setLoadingAudioId(null);
    setSpeakingId(null);
  };

  useEffect(() => {
    const cache = audioCacheRef.current;
    return () => {
      ttsAbortRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
    };
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setAutoFollow(distanceFromBottom < 80);
  };

  useEffect(() => {
    if (!autoFollow) return;
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isStreaming, autoFollow]);

  const scrollToBottom = () => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      setAutoFollow(true);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyAksara = async (id: string, aksaraText: string) => {
    try {
      await navigator.clipboard.writeText(aksaraText);
      setCopiedAksaraId(id);
      setTimeout(() => setCopiedAksaraId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleToggleAksara = (id: string) => {
    setOpenAksaraIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleDownloadImage = async (imageUrl: string, prompt?: string) => {
    const slug = (prompt || 'baraya-gambar')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const ext =
      imageUrl.startsWith('data:image/jpeg') || /\.jpe?g(\?|$)/i.test(imageUrl)
        ? 'jpg'
        : imageUrl.startsWith('data:image/webp') || /\.webp(\?|$)/i.test(imageUrl)
          ? 'webp'
          : 'png';
    const filename = `${slug || 'baraya-gambar'}.${ext}`;

    if (imageUrl.startsWith('http')) {
      try {
        const response = await fetch(imageUrl);
        if (response.ok) {
          const blob = await response.blob();
          const objectUrl = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = objectUrl;
          link.download = filename;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(objectUrl);
          return;
        }
      } catch {
        // Fallback to direct anchor if blob fetch fails
      }
    }

    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = filename;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const playAudioUrl = (id: string, url: string) => {
    const audio = new Audio(url);
    audioRef.current = audio;
    setSpeakingId(id);

    audio.onended = () => {
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
      setSpeakingId((prev) => (prev === id ? null : prev));
    };

    audio.onerror = () => {
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
      setSpeakingId((prev) => (prev === id ? null : prev));
    };

    void audio.play().catch(() => {
      if (audioRef.current === audio) {
        audioRef.current = null;
      }
      setSpeakingId((prev) => (prev === id ? null : prev));
    });
  };

  const speakWithBrowserFallback = (id: string, spokenText: string) => {
    if (!supportsSpeechFallback) return;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(spokenText);
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = pickFallbackMaleVoice(voices);
    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    } else {
      utterance.lang = 'id-ID';
    }
    utterance.rate = 0.9;
    utterance.pitch = 0.85;

    utterance.onend = () => {
      setSpeakingId((prev) => (prev === id ? null : prev));
    };
    utterance.onerror = () => {
      setSpeakingId((prev) => (prev === id ? null : prev));
    };

    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleToggleSpeech = async (id: string, text: string) => {
    if (speakingId === id || loadingAudioId === id) {
      stopAllAudio();
      return;
    }

    const spokenText = stripMarkdownForSpeech(text);
    if (!spokenText) return;

    stopAllAudio();

    const cacheKey = `${id}:${spokenText.length}`;
    const cachedUrl = audioCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      playAudioUrl(id, cachedUrl);
      return;
    }

    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setLoadingAudioId(id);

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: spokenText }),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`TTS HTTP ${res.status}`);
      }

      const blob = await res.blob();
      if (controller.signal.aborted) {
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      audioCacheRef.current.set(cacheKey, objectUrl);
      setLoadingAudioId(null);
      playAudioUrl(id, objectUrl);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setLoadingAudioId((prev) => (prev === id ? null : prev));
        return;
      }
      setLoadingAudioId((prev) => (prev === id ? null : prev));
      speakWithBrowserFallback(id, spokenText);
    } finally {
      if (ttsAbortRef.current === controller) {
        ttsAbortRef.current = null;
      }
    }
  };

  const lastMessageIndex = messages.length - 1;

  return (
    <div className="relative flex-1 min-h-0">
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto px-4 sm:px-6 py-6"
      >
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.map((msg, index) => {
            const isUser = msg.role === 'user';
            const isLast = index === lastMessageIndex;
            const isSpeaking = speakingId === msg.id;
            const isLoadingAudio = loadingAudioId === msg.id;

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[85%] sm:max-w-[75%]">
                    <div className="px-4 py-3 rounded-2xl rounded-br-sm bg-teal-700 dark:bg-teal-600 text-white text-[15px] leading-relaxed whitespace-pre-wrap break-words space-y-2.5">
                      {msg.imageUrl && (
                        <img
                          src={msg.imageUrl}
                          alt="Gambar nu diunggah ku anjeun"
                          onClick={() =>
                            setPreviewImage({
                              url: msg.imageUrl!,
                              alt: 'Gambar nu diunggah ku anjeun',
                            })
                          }
                          className="w-full max-w-[280px] max-h-64 rounded-xl object-cover border border-white/20 cursor-zoom-in bg-slate-900/20"
                        />
                      )}
                      {msg.text.trim().length > 0 && <div>{msg.text}</div>}
                    </div>
                    <div className="mt-1.5 flex justify-end text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      <span>Anjeun</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{formatMessageTime(msg.timestamp)}</span>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex items-start gap-3 sm:gap-4">
                <BrandEmblem size="sm" className="mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1.5 tabular-nums">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Baraya
                    </span>
                    {msg.basaStyle && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                        {msg.basaStyle === 'lemes' ? 'Lemes' : 'Loma'}
                      </span>
                    )}
                    {msg.mode === 'cek_basa' && (
                      <span className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/60 text-[10px] font-medium text-teal-700 dark:text-teal-300">
                        Cek Basa
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatMessageTime(msg.timestamp)}</span>
                  </div>

                  {msg.isError ? (
                    <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-sm text-red-800 dark:text-red-200">
                      <div className="flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="leading-relaxed font-medium">{msg.text}</p>
                          {msg.errorDetail && (
                            <p className="mt-1.5 text-xs font-mono text-red-700/90 dark:text-red-300/90 break-words bg-red-100/70 dark:bg-red-900/30 px-2.5 py-1.5 rounded-lg">
                              {msg.errorDetail}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={onRetryLast}
                            className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Cobian Deui</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : msg.text.length === 0 && !msg.imageUrl && isStreaming && isLast ? (
                    msg.isGeneratingImage ? (
                      <div className="max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 p-4 space-y-3">
                        <div className="inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 font-medium">
                          <Loader2 className="w-4 h-4 animate-spin text-teal-600 dark:text-teal-400" />
                          <span>Baraya nuju ngagambar...</span>
                        </div>
                        <div className="aspect-square w-full rounded-lg bg-slate-200/70 dark:bg-slate-800/80 animate-pulse flex items-center justify-center">
                          <ImageIcon className="w-8 h-8 text-slate-400 dark:text-slate-600" />
                        </div>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-2 py-1 text-sm text-slate-500 dark:text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin text-teal-600 dark:text-teal-400" />
                        <span>Baraya nuju mikir...</span>
                      </div>
                    )
                  ) : (
                    <>
                      {msg.text.trim().length > 0 && <MarkdownContent content={msg.text} />}

                      {msg.imageUrl && (
                        <div className="mt-3 max-w-md rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900">
                          <div className="relative group bg-slate-100 dark:bg-slate-950/60">
                            <img
                              src={msg.imageUrl}
                              alt={msg.imagePrompt || 'Gambar hasil karya Baraya'}
                              referrerPolicy="no-referrer"
                              onClick={() =>
                                setPreviewImage({
                                  url: msg.imageUrl!,
                                  alt: msg.imagePrompt || 'Gambar hasil karya Baraya',
                                })
                              }
                              className="w-full h-auto max-h-[420px] object-contain block cursor-zoom-in"
                            />
                          </div>
                          <div className="px-3 py-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0 flex items-center gap-1.5">
                              <span className="truncate text-slate-500 dark:text-slate-400">
                                {msg.imagePrompt || 'Gambar ti Baraya'}
                              </span>
                              {msg.imageSourceLabel && msg.imageSourceUrl && (
                                <a
                                  href={msg.imageSourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="shrink-0 text-[11px] text-teal-700 dark:text-teal-400 hover:underline"
                                >
                                  · {msg.imageSourceLabel}
                                </a>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewImage({
                                    url: msg.imageUrl!,
                                    alt: msg.imagePrompt || 'Gambar hasil karya Baraya',
                                  })
                                }
                                aria-label="Tingali gambar langkung ageung"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Maximize2 className="w-3.5 h-3.5" />
                                <span>Gedéan</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void handleDownloadImage(msg.imageUrl!, msg.imagePrompt);
                                }}
                                aria-label="Unduh gambar"
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 font-medium transition-colors cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Unduh</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Assistant Message Actions: Salin, Aksara Sunda, Dangukeun, Bagikeun ka WA, Ulangi */}
                      {!(isStreaming && isLast) && (msg.text.trim().length > 0 || msg.imageUrl) && (
                        <>
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleCopy(msg.id, msg.text)}
                              aria-label="Salin waleran"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                                  <span className="text-teal-700 dark:text-teal-400">Disalin!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Salin</span>
                                </>
                              )}
                            </button>

                            {msg.text.trim().length > 0 && (
                              <button
                                type="button"
                                onClick={() => handleToggleAksara(msg.id)}
                                aria-expanded={Boolean(openAksaraIds[msg.id])}
                                aria-label="Témbongkeun transliterasi Aksara Sunda"
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                                  openAksaraIds[msg.id]
                                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                                }`}
                              >
                                <Languages className="w-3.5 h-3.5" />
                                <span>Aksara Sunda</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                void handleToggleSpeech(msg.id, msg.text);
                              }}
                              aria-pressed={isSpeaking || isLoadingAudio}
                              aria-label={
                                isLoadingAudio
                                  ? 'Batal nyiapkeun sora'
                                  : isSpeaking
                                    ? 'Eureunkeun sora'
                                    : 'Dangukeun waleran'
                              }
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                                isSpeaking || isLoadingAudio
                                  ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                              }`}
                            >
                              {isLoadingAudio ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Nyiapkeun...</span>
                                </>
                              ) : isSpeaking ? (
                                <>
                                  <VolumeX className="w-3.5 h-3.5" />
                                  <span>Eureunkeun</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3.5 h-3.5" />
                                  <span>Dangukeun</span>
                                </>
                              )}
                            </button>

                            {msg.text.trim().length > 0 && (
                              <a
                                href={buildWhatsAppShareUrl(msg.text, msg.imageUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Bagikeun waleran ka WhatsApp"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>Bagikeun ka WA</span>
                              </a>
                            )}

                            {isLast && (
                              <button
                                type="button"
                                onClick={() => {
                                  stopAllAudio();
                                  onRegenerate();
                                }}
                                aria-label="Ulangi waleran"
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Ulangi</span>
                              </button>
                            )}
                          </div>

                          {openAksaraIds[msg.id] && msg.text.trim().length > 0 && (() => {
                            const aksaraText = toAksaraSunda(msg.text);
                            return (
                              <div className="mt-2.5 rounded-xl border border-teal-200/80 dark:border-teal-900/60 bg-teal-50/50 dark:bg-teal-950/30 p-3.5">
                                <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-teal-200/60 dark:border-teal-900/50">
                                  <span className="text-xs font-semibold text-teal-800 dark:text-teal-300">
                                    Aksara Sunda Baku
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyAksara(msg.id, aksaraText)}
                                    aria-label="Salin Aksara Sunda"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-xs font-medium text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 transition-colors cursor-pointer"
                                  >
                                    {copiedAksaraId === msg.id ? (
                                      <>
                                        <Check className="w-3.5 h-3.5" />
                                        <span>Aksara Disalin!</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3.5 h-3.5" />
                                        <span>Salin Aksara</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                                <div className="font-sundanese text-lg sm:text-xl leading-[2.1] text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words select-all">
                                  {aksaraText}
                                </div>
                              </div>
                            );
                          })()}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Scroll to bottom helper */}
      {!autoFollow && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="Turun ka pesen panganyarna"
          className="absolute bottom-4 right-5 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <ArrowDown className="w-3.5 h-3.5" />
          <span>Ka handap</span>
        </button>
      )}

      {/* Lightbox Image Preview */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau gambar"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-3xl w-full max-h-[90vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              aria-label="Tutup pratinjau gambar"
              className="self-end inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-medium border border-slate-700 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Tutup</span>
            </button>
            <img
              src={previewImage.url}
              alt={previewImage.alt}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] w-auto max-w-full rounded-xl border border-slate-700/80 shadow-2xl object-contain bg-slate-900"
            />
          </div>
        </div>
      )}
    </div>
  );
}

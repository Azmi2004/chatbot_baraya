import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from 'react';
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  SendHorizontal,
  SpellCheck,
  Square,
  X,
} from 'lucide-react';
import type { BasaStyle, ChatMode, UploadedImageAttachment } from '../types/chat';
import { prepareImageAttachment } from '../utils/imageUpload';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface ChatComposerProps {
  isStreaming: boolean;
  basaStyle: BasaStyle;
  chatMode: ChatMode;
  onChangeChatMode: (mode: ChatMode) => void;
  onSend: (text: string, attachment?: UploadedImageAttachment) => void;
  onStop: () => void;
}

export function ChatComposer({
  isStreaming,
  basaStyle,
  chatMode,
  onChangeChatMode,
  onSend,
  onStop,
}: ChatComposerProps) {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<UploadedImageAttachment | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<'su-ID' | 'id-ID'>('su-ID');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const baseTextBeforeSpeechRef = useRef('');
  const finalSpeechRef = useRef('');
  const fallbackAttemptedRef = useRef(false);
  const manualStopRef = useRef(false);

  const supportsVoiceInput = getSpeechRecognitionConstructor() !== null;

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      manualStopRef.current = true;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  const stopVoiceCapture = () => {
    manualStopRef.current = true;
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error if already inactive
    }
    setIsListening(false);
  };

  const startRecognitionSession = (lang: 'su-ID' | 'id-ID') => {
    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      setVoiceNotice('Browser ieu teu acan ngarojong rékam sora otomatis.');
      return;
    }

    manualStopRef.current = false;
    setVoiceNotice(null);
    setVoiceLang(lang);

    const recognition = new SpeechRec();
    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interim = '';
      let finalized = '';
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript ?? '';
        if (result.isFinal) {
          finalized += transcript;
        } else {
          interim += transcript;
        }
      }
      if (finalized) {
        finalSpeechRef.current = finalized.trim();
      }
      const combinedSpeech = [finalSpeechRef.current || finalized.trim(), interim.trim()]
        .filter(Boolean)
        .join(' ')
        .trim();

      const prefix = baseTextBeforeSpeechRef.current.trim();
      const nextValue = [prefix, combinedSpeech].filter(Boolean).join(' ');
      setInput(nextValue);
    };

    recognition.onerror = (event) => {
      const code = event.error;
      if (
        (code === 'language-not-supported' || code === 'service-not-allowed') &&
        lang === 'su-ID' &&
        !fallbackAttemptedRef.current
      ) {
        fallbackAttemptedRef.current = true;
        recognitionRef.current = null;
        startRecognitionSession('id-ID');
        return;
      }

      if (code === 'not-allowed') {
        setVoiceNotice('Idin mikropon ditolak. Mangga aktipkeun idin mikropon dina browser.');
      } else if (code === 'no-speech') {
        setVoiceNotice('Teu kakuping aya sora. Mangga cobian nyarios langkung caket.');
      } else if (code !== 'aborted') {
        setVoiceNotice('Gagal ngarékam sora. Mangga cobian deui atawa ketik langsung.');
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      setIsListening(false);
      textareaRef.current?.focus();
    };

    recognitionRef.current = recognition;
    setIsListening(true);

    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceNotice('Mikropon teu tiasa dihurungkeun sakedap. Mangga cobian deui.');
    }
  };

  const handleToggleVoice = () => {
    if (isStreaming) return;
    if (isListening) {
      stopVoiceCapture();
      return;
    }

    if (!supportsVoiceInput) {
      setVoiceNotice('Browser ieu teu acan ngarojong rékam sora otomatis.');
      return;
    }

    baseTextBeforeSpeechRef.current = input;
    finalSpeechRef.current = '';
    fallbackAttemptedRef.current = false;
    startRecognitionSession('su-ID');
  };

  const processSelectedFile = async (file: File) => {
    setImageNotice(null);
    setIsProcessingImage(true);
    try {
      const prepared = await prepareImageAttachment(file);
      setAttachment(prepared);
      textareaRef.current?.focus();
    } catch (err) {
      setImageNotice(
        err instanceof Error ? err.message : 'Hapunten, gambar teu tiasa diprosés.'
      );
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void processSelectedFile(file);
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void processSelectedFile(file);
          return;
        }
      }
    }
  };

  const handleSubmit = () => {
    const trimmed = input.trim();
    if ((!trimmed && !attachment) || isStreaming || isProcessingImage) return;
    if (isListening) {
      stopVoiceCapture();
    }
    setVoiceNotice(null);
    setImageNotice(null);

    const textToSend =
      trimmed ||
      (chatMode === 'cek_basa'
        ? 'Mangga baca jeung pariksa tulisan Basa Sunda dina gambar ieu.'
        : 'Mangga tingali, baca, atawa jelaskeun eusi gambar ieu dina Basa Sunda.');

    onSend(textToSend, attachment ?? undefined);
    setInput('');
    setAttachment(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const canSend =
    (input.trim().length > 0 || attachment !== null) && !isStreaming && !isProcessingImage;
  const placeholderText = attachment
    ? 'Tambahkeun patarosan ngeunaan gambar ieu (opsional)...'
    : chatMode === 'cek_basa'
      ? 'Tulis atawa témpél kalimah Basa Sunda nu rék dipariksa éjaan & undak-usukna...'
      : basaStyle === 'lemes'
        ? 'Tulis pesen dina Basa Sunda Lemes (mangga naros, unggah poto, atawa nyuhunkeun gambar)...'
        : 'Tulis pesen dina Basa Sunda Loma (hayu ngobrol santai, unggah poto, atawa ménta gambar)...';

  return (
    <div className="border-t border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 px-4 sm:px-6 pt-2.5 pb-3 sm:pb-4">
      <div className="max-w-3xl mx-auto">
        {/* Mode Switcher Bar: Obrolan Biasa vs Cek Basa Sunda */}
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div
            className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-0.5"
            role="group"
            aria-label="Pilih mode obrolan"
          >
            <button
              type="button"
              onClick={() => onChangeChatMode('chat')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                chatMode === 'chat'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Ngobrol</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeChatMode('cek_basa')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                chatMode === 'cek_basa'
                  ? 'bg-teal-700 dark:bg-teal-600 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <SpellCheck className="w-3.5 h-3.5" />
              <span>Cek Basa Sunda</span>
            </button>
          </div>

          {chatMode === 'cek_basa' && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-700 dark:text-teal-300">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Koréksi huruf é/e/eu, diksi &amp; undak-usuk basa</span>
            </span>
          )}
        </div>

        <div
          className={`rounded-2xl border px-3 py-2.5 transition-colors ${
            chatMode === 'cek_basa'
              ? 'border-teal-500/60 dark:border-teal-500/50 bg-teal-50/35 dark:bg-teal-950/20 focus-within:border-teal-600 dark:focus-within:border-teal-400'
              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 focus-within:border-teal-600 dark:focus-within:border-teal-500'
          }`}
        >
          {/* Image Attachment Preview */}
          {attachment && (
            <div className="mb-2.5 pb-2.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-3">
              <img
                src={attachment.dataUrl}
                alt={attachment.fileName || 'Pratinjau lampiran gambar'}
                className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white dark:bg-slate-950"
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                  {attachment.fileName || 'Gambar siap dianalisis'}
                </div>
                <div className="text-[11px] text-teal-700 dark:text-teal-400">
                  Gambar siap dikirim ka Baraya
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Hapus lampiran gambar"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            {/* Hidden file input + Left upload button */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              aria-hidden="true"
            />
            <button
              type="button"
              disabled={isStreaming || isProcessingImage}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Unggah atawa lampirkeun gambar"
              title="Unggah poto / gambar pikeun dibaca atawa dijelaskeun Baraya"
              className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                attachment
                  ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-500/60 text-teal-700 dark:text-teal-300 cursor-pointer'
                  : isStreaming || isProcessingImage
                    ? 'bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                    : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 hover:border-teal-500/60 cursor-pointer'
              }`}
            >
              {isProcessingImage ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ImagePlus className="w-4 h-4" />
              )}
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              placeholder={placeholderText}
              aria-label="Kolom nulis pesen Basa Sunda"
              className="flex-1 resize-none bg-transparent text-[15px] leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none max-h-40 py-1.5"
            />

            <div className="flex items-center gap-1.5 shrink-0">
              {!isStreaming && (
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  aria-pressed={isListening}
                  aria-label={isListening ? 'Eureunkeun rékam sora' : 'Ketik ku sora (Mikropon)'}
                  title={
                    !supportsVoiceInput
                      ? 'Browser teu acan ngarojong rékam sora'
                      : isListening
                        ? 'Eureunkeun rékam sora'
                        : 'Nyarios maké mikropon (su-ID / id-ID)'
                  }
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    isListening
                      ? 'bg-red-50 dark:bg-red-950/60 border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 animate-pulse'
                      : supportsVoiceInput
                        ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 hover:border-teal-500/60'
                        : 'bg-slate-100 dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600'
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              )}

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label="Eureunkeun jawaban"
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-200 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-medium transition-colors shrink-0 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Eureunkeun</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={!canSend}
                  aria-label={chatMode === 'cek_basa' ? 'Pariksa Basa Sunda' : 'Kirim pesen'}
                  className={`inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-medium transition-colors shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                    canSend
                      ? 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white cursor-pointer'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <SendHorizontal className="w-4 h-4" />
                  <span className="hidden sm:inline">
                    {chatMode === 'cek_basa' ? 'Pariksa' : 'Kirim'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] px-1">
          {isListening ? (
            <span className="text-red-600 dark:text-red-400 font-medium">
              Nuju ngadangukeun sora ({voiceLang})... Mangga nyarios, teras pencét ikon mikropon deui upami parantos réngsé.
            </span>
          ) : imageNotice ? (
            <span className="text-amber-700 dark:text-amber-400 font-medium">{imageNotice}</span>
          ) : voiceNotice ? (
            <span className="text-amber-700 dark:text-amber-400 font-medium">{voiceNotice}</span>
          ) : (
            <span className="text-slate-400 dark:text-slate-500">
              Pencét Enter pikeun ngirim · Shift + Enter pikeun baris anyar
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

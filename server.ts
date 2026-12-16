import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type BasaStyle = 'loma' | 'lemes';
type ChatMode = 'chat' | 'cek_basa';

interface IncomingImagePayload {
  mimeType?: string;
  data?: string;
}

interface IncomingMessage {
  role: 'user' | 'model';
  text: string;
  image?: IncomingImagePayload;
}

function normalizeBasaStyle(value: unknown): BasaStyle {
  return value === 'lemes' ? 'lemes' : 'loma';
}

function normalizeChatMode(value: unknown): ChatMode {
  return value === 'cek_basa' ? 'cek_basa' : 'chat';
}

function buildSystemInstruction(basaStyle: BasaStyle, mode: ChatMode = 'chat'): string {
  const styleBlock =
    basaStyle === 'lemes'
      ? `GAYA BASA — BASA LEMES (HALUS & SOPAN):
- Gunakeun Basa Sunda Lemes anu halus, hormat, tur merenah dina undak-usuk basa.
- Paké kecap gaganti: "abdi" atawa "sim kuring" (pikeun diri sorangan), sarta "anjeun", "salira", atawa "baraya" (pikeun pamaké).
- Paké kecap lemes sapopoé anu merenah (contona: muhun, henteu, mangga, punten, hatur nuhun, nuju, parantos, tiasa, hoyong, kedah, sumping, angkat, mulih, nyarios, ningali, ngadangukeun).
- Hindari kecap kasar atawa kecap loma anu kurang merenah dina suasana hormat.`
      : `GAYA BASA — BASA LOMA (SANTAI & AKRAB):
- Gunakeun Basa Sunda Loma anu santai, haneut, akrab, tapi tetep sopan jeung ngajénan.
- Paké kecap gaganti: "kuring" atawa "abdi" (pikeun diri sorangan), sarta "anjeun" atawa "baraya" (pikeun pamaké). Tetep hindari kecap kasar saperti "aing" atawa "sia".
- Paké kecap loma sapopoé anu alami jeung merenah (contona: enya, henteu, hayu, keur, geus, bisa, hayang, kudu, datang, indit, balik, ngomong, nempo, ngadéngé).`;

  const modeBlock =
    mode === 'cek_basa'
      ? `MODE HUSUS — CEK BASA SUNDA (KORÉKSI TATA BAHASA & ÉJAAN):
Pamaké keur ngirimkeun kalimah atawa paragraf Basa Sunda pikeun dipariksa. Tugas anjeun nyaéta:
1. Pariksa kalimah pamaké sacara taliti:
   - Pamakéan aksara vokal Sunda: bédana "é" (télé, téh, rék, bérés), "e" (pepet: keur, heula, bener, resep), jeung "eu" (geus, leuwih, beureum, seueur).
   - Éjaan, tanda baca, jeung spasi (contona awalan "di-" pikeun kecap pagawéan dihijikeun, sedengkeun kecap pangantét "di" pikeun tempat dipisah).
   - Diksi (pilihan kecap) jeung struktur kalimah sangkan alami.
   - Katepatan undak-usuk basa (naha geus konsistén maké Basa Loma atawa Basa Lemes, sarta benerkeun lamun pacampur atawa salah nempatkeun kecap lemes pikeun diri sorangan vs batur).
2. Susun waleran maké format markdown nu rapih dina Basa Sunda:
   - **Kalimah nu Dilereskeun (${basaStyle === 'lemes' ? 'Basa Lemes' : 'Basa Loma'}):** Tulis hasil koréksi lengkep anu geus merenah.
   - **Pérsian Séjénna (${basaStyle === 'lemes' ? 'Basa Loma' : 'Basa Lemes'}):** Tulis conto padananna dina gaya basa hijina sangkan pamaké bisa ngabandingkeun.
   - **Ringkesan Koréksi:** Jéntrékeun poin-poin anu dibenerkeun (aksara é/e/eu, éjaan, diksi, jeung undak-usuk basa) kalawan jelas jeung ramah.
3. Lamun kalimah pamaké geus bener pisan, puji sacara haneut sarta béré saran leutik upama aya nu bisa dilemeskeun atawa dialuskeun deui.`
      : `GAYA OBROLAN:
- Jawaban ulah kaku kawas tarjamahan mesin. Paké gaya ngobrol sapopoé nu haneut, jelas, jeung langsung kana inti patarosan. Lamun perlu daptar atawa léngkah-léngkah, paké format markdown nu rapih.`;

  return `Anjeun téh "Baraya", asistén AI anu ramah, santai, tur sopan.
ATURAN UTAMA:
1. Anjeun WAJIB ngajawab SAPINUHNA maké Basa Sunda anu alami tur gampang kaharti.
2. Sanajan pamaké nanya maké Basa Indonésia, Basa Inggris, atawa basa campuran, anjeun tetep kudu ngajawab maké Basa Sunda. (Lamun pamaké ménta tarjamahan istilah asing, terangkeun dina Basa Sunda).
3. Gunakeun éjaan Basa Sunda nu bener jeung merenah (ngabédakeun "é", "e", jeung "eu", contona: téh, rék, keur, heula, jeung, enya, henteu, muhun, mangga).
4. Upami pamaké ngirimkeun poto atawa gambar, baca tulisanana (kaasup tulisan Basa Sunda, soal pangajaran, menu, atawa Aksara Sunda upama aya), tarjamahkeun, atawa jelaskeun eusi gambarna sacara jéntré dina Basa Sunda luyu jeung gaya basa anu aktip.

${styleBlock}

${modeBlock}`;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const GEMINI_MODEL = 'gemini-3.1-flash-lite';
const FALLBACK_GEMINI_MODEL = 'gemini-4-hydrogen';
const IMAGE_MODELS = [
  'gemini-3.1-flash-lite-image',
  'gemini-nano-banana-2.1',
  'gemini-3-pro-image',
] as const;
const TTS_PRIMARY_MODEL = 'gemini-3.8-flash-tts';
const TTS_FALLBACK_MODEL = 'gemini-3.8-flash-lite-tts';
const BARAYA_VOICE_STYLE =
  'Suara pria dewasa yang hangat, tenang, dan bersahaja dengan nada suara menengah-rendah, tempo bicara santai seperti ngobrol akrab di teras rumah, ramah, dan penuh empati dalam Bahasa Sunda sehari-hari.';
const LOG_FILE_PATH = '/tmp/baraya-server.log';
let groundingQuotaBlockedUntil = 0;
let geminiImageQuotaBlockedUntil = 0;

function appendServerLog(level: 'INFO' | 'ERROR', event: string, data?: Record<string, unknown>) {
  const entry = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...(data ?? {}),
  });
  if (level === 'ERROR') {
    console.error(entry);
  } else {
    console.log(entry);
  }
  try {
    fs.appendFileSync(LOG_FILE_PATH, `${entry}\n`, 'utf8');
  } catch {
    // Ignore log file write failure
  }
}

function sanitizeErrorText(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[API_KEY_REDACTED]')
    .replace(/AQ\.[0-9A-Za-z\-_]{20,}/g, '[API_KEY_REDACTED]');
}

function extractErrorInfo(err: unknown): { status?: number; rawMessage: string } {
  let status: number | undefined;
  let rawMessage = err instanceof Error ? err.message : String(err);

  if (typeof err === 'object' && err !== null) {
    const record = err as Record<string, unknown>;
    if (typeof record.status === 'number') {
      status = record.status;
    } else if (typeof record.statusCode === 'number') {
      status = record.statusCode;
    }
  }

  // @google/genai sometimes nests JSON inside Error.message multiple levels deep
  for (let depth = 0; depth < 3; depth++) {
    const jsonStart = rawMessage.indexOf('{');
    const jsonEnd = rawMessage.lastIndexOf('}');
    if (jsonStart === -1 || jsonEnd <= jsonStart) {
      break;
    }
    try {
      const parsed = JSON.parse(rawMessage.slice(jsonStart, jsonEnd + 1)) as {
        error?: { code?: number; message?: string; status?: string };
        code?: number;
        message?: string;
        status?: string;
      };
      const errObj = parsed.error ?? parsed;
      if (typeof errObj.code === 'number' && !status) {
        status = errObj.code;
      }
      if (typeof errObj.message === 'string' && errObj.message.trim().length > 0) {
        const prefix =
          typeof errObj.status === 'string' && errObj.status.trim().length > 0
            ? `${errObj.status}: `
            : '';
        rawMessage = `${prefix}${errObj.message.trim()}`;
      } else {
        break;
      }
    } catch {
      break;
    }
  }

  return {
    status,
    rawMessage: sanitizeErrorText(rawMessage).replace(/\s+/g, ' ').trim(),
  };
}

function mapGeminiErrorMessage(err: unknown, modelName = GEMINI_MODEL): {
  status: number;
  message: string;
  detail: string;
} {
  const { status, rawMessage } = extractErrorInfo(err);
  const lower = rawMessage.toLowerCase();

  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated') ||
    lower.includes('invalid_argument')
  ) {
    return {
      status: status ?? 403,
      message:
        'Konci API Gemini teu valid atanapi teu acan diaktifkeun. Mangga pariksa dina panel Settings > Secrets.',
      detail: rawMessage,
    };
  }

  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      message:
        'Kuota paménta keur pinuh sakedap (429). Mangga antosan sababaraha detik lajeng cobian deui.',
      detail: rawMessage,
    };
  }

  if (status === 404 || lower.includes('not_found') || lower.includes('is not found')) {
    return {
      status: 404,
      message: `Modél AI "${modelName}" teu kapanggih atanapi teu didukung. Mangga pariksa konfigurasi modél.`,
      detail: rawMessage,
    };
  }

  if (
    status === 503 ||
    status === 504 ||
    lower.includes('unavailable') ||
    lower.includes('overloaded') ||
    lower.includes('high demand') ||
    lower.includes('fetch failed') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('timeout') ||
    lower.includes('aborted')
  ) {
    return {
      status: status ?? 503,
      message:
        'Server Gemini AI keur ngalaman lonjakan paménta atanapi sambungan kalangkung lila. Mangga antosan sababaraha detik teras pencét "Cobian Deui".',
      detail: rawMessage,
    };
  }

  return {
    status: status ?? 500,
    message:
      'Hapunten, aya gangguan nalika nyambung ka layanan AI. Mangga cobian deui.',
    detail: rawMessage,
  };
}

function isTransientHighDemandError(err: unknown): boolean {
  const { status, rawMessage } = extractErrorInfo(err);
  const lower = rawMessage.toLowerCase();
  return (
    status === 503 ||
    status === 504 ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('timeout') ||
    lower.includes('aborted') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

function isGroundingQuotaOrToolError(err: unknown): boolean {
  const { status, rawMessage } = extractErrorInfo(err);
  const lower = rawMessage.toLowerCase();
  return (
    status === 429 ||
    status === 400 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('google_search') ||
    lower.includes('googlesearch') ||
    lower.includes('tool')
  );
}

function sleepWithAbort(ms: number, isAborted: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    if (isAborted()) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    const checkInterval = setInterval(() => {
      if (isAborted()) {
        clearTimeout(timer);
        clearInterval(checkInterval);
        resolve();
      }
    }, 100);
    setTimeout(() => clearInterval(checkInterval), ms + 50);
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, model: GEMINI_MODEL, fallbackModel: FALLBACK_GEMINI_MODEL });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const requestStartedAt = Date.now();
    const ai = getAiClient();
    if (!ai) {
      appendServerLog('ERROR', 'chat_missing_api_key');
      res.status(500).json({
        error: 'GEMINI_API_KEY teu acan disetél di server. Mangga atur heula dina Settings > Secrets.',
        detail: 'Missing or placeholder GEMINI_API_KEY in server environment.',
      });
      return;
    }

    const body = req.body as {
      messages?: IncomingMessage[];
      basaStyle?: unknown;
      mode?: unknown;
    };
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const basaStyle = normalizeBasaStyle(body.basaStyle);
    const chatMode = normalizeChatMode(body.mode);
    const systemInstruction = buildSystemInstruction(basaStyle, chatMode);

    if (messages.length === 0) {
      res.status(400).json({ error: 'Pesen teu kenging kosong.' });
      return;
    }

    let hasUploadedImage = false;
    const formattedContents = messages
      .map((m) => {
        if (!m) return null;
        const rawText = typeof m.text === 'string' ? m.text.trim() : '';
        const parts: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        > = [];

        if (m.image && typeof m.image.data === 'string' && m.image.data.trim().length > 0) {
          const rawData = m.image.data.trim().replace(/^data:[^;]+;base64,/i, '');
          const mimeType =
            typeof m.image.mimeType === 'string' && m.image.mimeType.startsWith('image/')
              ? m.image.mimeType
              : 'image/jpeg';
          if (rawData.length > 0) {
            hasUploadedImage = true;
            parts.push({
              inlineData: {
                mimeType,
                data: rawData,
              },
            });
          }
        }

        if (rawText.length > 0) {
          parts.push({ text: rawText });
        } else if (parts.length > 0) {
          parts.push({
            text:
              chatMode === 'cek_basa'
                ? 'Mangga baca jeung pariksa tulisan Basa Sunda dina gambar ieu.'
                : 'Mangga tingali, baca, atawa jelaskeun eusi gambar ieu dina Basa Sunda.',
          });
        }

        if (parts.length === 0) return null;
        return {
          role: m.role === 'model' ? 'model' : 'user',
          parts,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    if (formattedContents.length === 0) {
      res.status(400).json({ error: 'Eusi pesen teu valid.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    let clientClosed = false;
    let activeAbort: AbortController | null = null;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        activeAbort?.abort(new Error('Client disconnected'));
      }
    });

    const keepAliveTimer = setInterval(() => {
      if (!clientClosed && !res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 8000);

    let hasWrittenChunk = false;

    const streamFromModel = async (
      modelName: string,
      firstChunkTimeoutMs: number,
      useSearchGrounding: boolean
    ) => {
      const attemptAbort = new AbortController();
      activeAbort = attemptAbort;

      let receivedActivity = false;
      let didTimeout = false;
      const firstChunkTimer = setTimeout(() => {
        if (!receivedActivity) {
          didTimeout = true;
          attemptAbort.abort(
            new Error(`Model ${modelName} timeout after ${firstChunkTimeoutMs}ms waiting for first chunk`)
          );
        }
      }, firstChunkTimeoutMs);

      try {
        const responseStream = await ai.models.generateContentStream({
          model: modelName,
          contents: formattedContents,
          config: {
            systemInstruction,
            ...(useSearchGrounding && chatMode !== 'cek_basa' && !hasUploadedImage
              ? { tools: [{ googleSearch: {} }] }
              : {}),
            ...(modelName === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            abortSignal: attemptAbort.signal,
          },
        });

        let chunkCount = 0;
        const groundingUrls = new Set<string>();

        for await (const chunk of responseStream) {
          if (clientClosed) {
            break;
          }

          const groundingChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (Array.isArray(groundingChunks) && groundingChunks.length > 0) {
            if (!receivedActivity) {
              receivedActivity = true;
              clearTimeout(firstChunkTimer);
            }
            for (const gChunk of groundingChunks) {
              const uri = gChunk?.web?.uri;
              if (typeof uri === 'string' && uri.trim().length > 0) {
                groundingUrls.add(uri.trim());
              }
            }
          }

          let chunkText: string | undefined;
          try {
            chunkText = chunk.text;
          } catch {
            chunkText = undefined;
          }

          if (chunkText) {
            if (!receivedActivity) {
              receivedActivity = true;
              clearTimeout(firstChunkTimer);
            }
            chunkCount++;
            hasWrittenChunk = true;
            res.write(`data: ${JSON.stringify({ type: 'chunk', text: chunkText })}\n\n`);
          }
        }
        return { chunkCount, groundingCount: groundingUrls.size };
      } catch (err) {
        if (didTimeout) {
          throw new Error(`Model ${modelName} timeout after ${firstChunkTimeoutMs}ms waiting for first chunk`);
        }
        throw err;
      } finally {
        clearTimeout(firstChunkTimer);
        if (activeAbort === attemptAbort) {
          activeAbort = null;
        }
      }
    };

    const runAttemptSequence = async (
      sequence: Array<{
        model: string;
        timeoutMs: number;
        delayBeforeMs: number;
        useSearchGrounding: boolean;
      }>
    ): Promise<{ chunkCount: number; groundingCount: number; succeeded: boolean; lastError: unknown }> => {
      let lastErr: unknown = null;
      for (let idx = 0; idx < sequence.length; idx++) {
        if (clientClosed) break;
        const attempt = sequence[idx];
        if (attempt.delayBeforeMs > 0) {
          const jitter = Math.floor(Math.random() * 250);
          await sleepWithAbort(attempt.delayBeforeMs + jitter, () => clientClosed);
          if (clientClosed) break;
        }

        activeModel = attempt.model;
        activeGrounding = attempt.useSearchGrounding;
        try {
          const result = await streamFromModel(
            attempt.model,
            attempt.timeoutMs,
            attempt.useSearchGrounding
          );
          return {
            chunkCount: result.chunkCount,
            groundingCount: result.groundingCount,
            succeeded: true,
            lastError: null,
          };
        } catch (err) {
          lastErr = err;
          if (clientClosed || hasWrittenChunk) {
            throw err;
          }
          const canRetrySamePhase =
            (isTransientHighDemandError(err) ||
              (isGroundingQuotaOrToolError(err) && attempt.model === GEMINI_MODEL)) &&
            idx < sequence.length - 1;
          if (canRetrySamePhase) {
            const mappedAttempt = mapGeminiErrorMessage(err, attempt.model);
            appendServerLog('INFO', 'chat_attempt_retry', {
              attempt: idx + 1,
              model: attempt.model,
              useSearchGrounding: attempt.useSearchGrounding,
              status: mappedAttempt.status,
              nextModel: sequence[idx + 1].model,
              nextUseSearchGrounding: sequence[idx + 1].useSearchGrounding,
            });
            continue;
          }
          return { chunkCount: 0, groundingCount: 0, succeeded: false, lastError: err };
        }
      }
      return { chunkCount: 0, groundingCount: 0, succeeded: false, lastError: lastErr };
    };

    const groundingEnabled =
      chatMode !== 'cek_basa' &&
      !hasUploadedImage &&
      Date.now() >= groundingQuotaBlockedUntil;
    let activeModel = GEMINI_MODEL;
    let activeGrounding = groundingEnabled;
    try {
      appendServerLog('INFO', 'chat_request_start', {
        model: activeModel,
        basaStyle,
        mode: chatMode,
        hasUploadedImage,
        messageCount: formattedContents.length,
        googleSearchGrounding: groundingEnabled,
      });

      const groundedAttempts = [
        { model: GEMINI_MODEL, timeoutMs: 15000, delayBeforeMs: 0, useSearchGrounding: true },
        { model: FALLBACK_GEMINI_MODEL, timeoutMs: 15000, delayBeforeMs: 800, useSearchGrounding: true },
        { model: GEMINI_MODEL, timeoutMs: 18000, delayBeforeMs: 1800, useSearchGrounding: true },
        { model: FALLBACK_GEMINI_MODEL, timeoutMs: 18000, delayBeforeMs: 3000, useSearchGrounding: true },
      ];

      const ungroundedAttempts = [
        { model: GEMINI_MODEL, timeoutMs: 18000, delayBeforeMs: 0, useSearchGrounding: false },
        { model: FALLBACK_GEMINI_MODEL, timeoutMs: 18000, delayBeforeMs: 800, useSearchGrounding: false },
      ];

      let outcome = await runAttemptSequence(
        groundingEnabled ? groundedAttempts : ungroundedAttempts
      );

      if (
        groundingEnabled &&
        !outcome.succeeded &&
        !clientClosed &&
        !hasWrittenChunk &&
        outcome.lastError &&
        isGroundingQuotaOrToolError(outcome.lastError)
      ) {
        groundingQuotaBlockedUntil = Date.now() + 5 * 60 * 1000;
        const mappedGroundingErr = mapGeminiErrorMessage(outcome.lastError, activeModel);
        appendServerLog('INFO', 'chat_grounding_fallback_ungrounded', {
          model: activeModel,
          status: mappedGroundingErr.status,
        });
        outcome = await runAttemptSequence([
          { model: GEMINI_MODEL, timeoutMs: 18000, delayBeforeMs: 200, useSearchGrounding: false },
          { model: FALLBACK_GEMINI_MODEL, timeoutMs: 18000, delayBeforeMs: 800, useSearchGrounding: false },
        ]);
      }

      if (!outcome.succeeded && !clientClosed) {
        throw outcome.lastError ?? new Error('All model attempts failed');
      }

      const chunkCount = outcome.chunkCount;
      const groundingCount = outcome.groundingCount;

      if (!clientClosed) {
        appendServerLog('INFO', 'chat_request_done', {
          model: activeModel,
          useSearchGrounding: activeGrounding,
          chunkCount,
          groundingCount,
          durationMs: Date.now() - requestStartedAt,
        });
        res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      }
    } catch (err) {
      const mapped = mapGeminiErrorMessage(err, activeModel);
      appendServerLog('ERROR', 'chat_request_failed', {
        model: activeModel,
        status: mapped.status,
        detail: mapped.detail,
        durationMs: Date.now() - requestStartedAt,
      });
      if (!clientClosed) {
        res.write(
          `data: ${JSON.stringify({
            type: 'error',
            status: mapped.status,
            message: mapped.message,
            detail: mapped.detail,
          })}\n\n`
        );
      }
    } finally {
      clearInterval(keepAliveTimer);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    const requestStartedAt = Date.now();
    const ai = getAiClient();
    if (!ai) {
      res.status(500).json({
        error: 'GEMINI_API_KEY teu acan disetél di server. Mangga atur heula dina Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { text?: string };
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'Téks pikeun sora teu kenging kosong.' });
      return;
    }

    const spokenText = rawText.slice(0, 4000);
    const ttsAbort = new AbortController();
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        ttsAbort.abort(new Error('Client disconnected'));
      }
    });

    const generateSpeechWithModel = async (modelName: string) => {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: spokenText,
                speechMetadata: {
                  style: BARAYA_VOICE_STYLE,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: 'Charon',
              },
            },
          },
          abortSignal: ttsAbort.signal,
        },
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inlineData?.data) {
        throw new Error(`No audio data returned from ${modelName}`);
      }
      return {
        buffer: Buffer.from(inlineData.data, 'base64'),
        mimeType: inlineData.mimeType || 'audio/wav',
      };
    };

    let activeTtsModel = TTS_PRIMARY_MODEL;
    try {
      appendServerLog('INFO', 'tts_request_start', {
        model: activeTtsModel,
        textLength: spokenText.length,
      });

      let audioResult: { buffer: Buffer; mimeType: string };
      try {
        audioResult = await generateSpeechWithModel(TTS_PRIMARY_MODEL);
      } catch (primaryErr) {
        if (!clientClosed && isTransientHighDemandError(primaryErr)) {
          const mappedPrimary = mapGeminiErrorMessage(primaryErr, TTS_PRIMARY_MODEL);
          appendServerLog('ERROR', 'tts_primary_model_busy', {
            model: TTS_PRIMARY_MODEL,
            status: mappedPrimary.status,
            detail: mappedPrimary.detail,
            fallbackModel: TTS_FALLBACK_MODEL,
          });
          activeTtsModel = TTS_FALLBACK_MODEL;
          audioResult = await generateSpeechWithModel(TTS_FALLBACK_MODEL);
        } else {
          throw primaryErr;
        }
      }

      if (clientClosed) {
        return;
      }

      appendServerLog('INFO', 'tts_request_done', {
        model: activeTtsModel,
        bytes: audioResult.buffer.length,
        durationMs: Date.now() - requestStartedAt,
      });

      res.setHeader('Content-Type', audioResult.mimeType);
      res.setHeader('Cache-Control', 'no-store');
      res.send(audioResult.buffer);
    } catch (err) {
      if (clientClosed) {
        return;
      }
      const mapped = mapGeminiErrorMessage(err, activeTtsModel);
      appendServerLog('ERROR', 'tts_request_failed', {
        model: activeTtsModel,
        status: mapped.status,
        detail: mapped.detail,
        durationMs: Date.now() - requestStartedAt,
      });
      res.status(mapped.status).json({
        error: mapped.message,
        detail: mapped.detail,
      });
    }
  });

  app.post('/api/generate-image', async (req: Request, res: Response) => {
    const requestStartedAt = Date.now();
    const ai = getAiClient();
    if (!ai) {
      appendServerLog('ERROR', 'image_missing_api_key');
      res.status(500).json({
        error: 'GEMINI_API_KEY teu acan disetél di server. Mangga atur heula dina Settings > Secrets.',
        detail: 'Missing or placeholder GEMINI_API_KEY in server environment.',
      });
      return;
    }

    const body = req.body as {
      prompt?: string;
      userRequest?: string;
      aspectRatio?: string;
      basaStyle?: unknown;
    };
    const rawPrompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const userRequest = typeof body.userRequest === 'string' ? body.userRequest.trim() : rawPrompt;
    const basaStyle = normalizeBasaStyle(body.basaStyle);
    const imageSystemInstruction = buildSystemInstruction(basaStyle, 'chat');
    if (!rawPrompt) {
      res.status(400).json({ error: 'Déskripsi gambar teu kenging kosong.' });
      return;
    }

    const cleanedPrompt = rawPrompt.slice(0, 1000);
    const allowedAspectRatios = new Set(['1:1', '3:4', '4:3', '9:16', '16:9']);
    let aspectRatio = '1:1';
    if (typeof body.aspectRatio === 'string' && allowedAspectRatios.has(body.aspectRatio)) {
      aspectRatio = body.aspectRatio;
    } else {
      const lower = userRequest.toLowerCase();
      if (/\b16:9\b|\b(landscape|widescreen|banner|spanduk|wallpaper|melebar)\b/i.test(lower)) {
        aspectRatio = '16:9';
      } else if (/\b9:16\b|\b(portrait|vertical|tegak|story|reels|layar hp)\b/i.test(lower)) {
        aspectRatio = '9:16';
      } else if (/\b4:3\b/i.test(lower)) {
        aspectRatio = '4:3';
      } else if (/\b3:4\b/i.test(lower)) {
        aspectRatio = '3:4';
      }
    }

    const imageAbort = new AbortController();
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        imageAbort.abort(new Error('Client disconnected'));
      }
    });

    let activeImageModel: string = IMAGE_MODELS[0];

    const buildFallbackSearchQueries = (raw: string): string[] => {
      const normalized = raw
        .replace(/\b(imah)\b/gi, 'rumah')
        .replace(/\b(garafiti|grafiti)\b/gi, 'graffiti')
        .replace(/\b(poto)\b/gi, 'foto')
        .replace(/\b(naon|kumaha|cik|cing|cobi|pangnyieunkeun|jien|jieun|gambarkeun|gambarken|gambar|ken|keun|na|anu|nu|di|ka|ti|téh|teh|nya|ku|abdi|baraya|mangga|tolong|buatkan|bikinkan)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const words = normalized.split(' ').filter((w) => w.length >= 2);
      const queries = new Set<string>();
      if (normalized.length >= 2) queries.add(normalized);
      if (words.length >= 2) queries.add(words.slice(0, 3).join(' '));
      if (words.length >= 1) queries.add(words[words.length - 1]);
      if (raw.trim().length >= 2) queries.add(raw.trim());
      return Array.from(queries).filter((q) => q.length >= 2);
    };

    const generateTextWithFallback = async (
      promptText: string,
      options?: {
        systemInstruction?: string;
        responseMimeType?: string;
        responseSchema?: Record<string, unknown>;
      }
    ): Promise<string | null> => {
      const textModels = [GEMINI_MODEL, FALLBACK_GEMINI_MODEL];
      for (const textModel of textModels) {
        if (clientClosed) return null;
        try {
          const resp = await ai.models.generateContent({
            model: textModel,
            contents: [{ role: 'user', parts: [{ text: promptText }] }],
            config: {
              ...(options?.systemInstruction ? { systemInstruction: options.systemInstruction } : {}),
              ...(options?.responseMimeType ? { responseMimeType: options.responseMimeType } : {}),
              ...(options?.responseSchema ? { responseSchema: options.responseSchema } : {}),
              ...(textModel === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              abortSignal: imageAbort.signal,
            },
          });
          const text = resp.text?.trim();
          if (text) return text;
        } catch {
          // Try next text model
        }
      }
      return null;
    };

    const extractWikimediaQueries = async (): Promise<string[]> => {
      const fallbackQueries = buildFallbackSearchQueries(cleanedPrompt);
      try {
        const jsonRaw = await generateTextWithFallback(
          `Ubah permintaan gambar berikut menjadi 2 kata kunci pencarian foto singkat (2-4 kata) untuk Wikimedia Commons dalam Bahasa Indonesia dan/atau Bahasa Inggris. Contoh: "imah adat na baduy" -> primaryQuery: "Rumah Adat Baduy", secondaryQuery: "Baduy traditional house". Permintaan: "${userRequest.slice(0, 240)}"`,
          {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                primaryQuery: { type: Type.STRING },
                secondaryQuery: { type: Type.STRING },
              },
              required: ['primaryQuery', 'secondaryQuery'],
            },
          }
        );
        if (jsonRaw) {
          const parsed = JSON.parse(jsonRaw) as {
            primaryQuery?: string;
            secondaryQuery?: string;
          };
          const combined = [
            parsed.primaryQuery?.trim(),
            parsed.secondaryQuery?.trim(),
            ...fallbackQueries,
          ].filter((q): q is string => Boolean(q && q.length >= 2));
          return Array.from(new Set(combined));
        }
      } catch {
        // Fall back to deterministic normalization
      }
      return fallbackQueries;
    };

    interface WikimediaImageResult {
      imageUrl: string;
      mimeType: string;
      title: string;
      pageUrl: string;
    }

    const searchWikimediaCommonsImage = async (
      queries: string[]
    ): Promise<WikimediaImageResult | null> => {
      const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
      for (const query of queries) {
        if (clientClosed) return null;
        for (const useBitmapFilter of [true, false]) {
          const searchTerm = useBitmapFilter ? `${query} filetype:bitmap` : query;
          const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
            searchTerm
          )}&gsrlimit=8&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=960&format=json&origin=*`;

          try {
            const resp = await fetch(url, {
              headers: {
                'User-Agent': 'BarayaChatbot/1.0 (https://baraya.app)',
              },
              signal: imageAbort.signal,
            });
            if (!resp.ok) continue;

            const data = (await resp.json()) as {
              query?: {
                pages?: Record<
                  string,
                  {
                    index?: number;
                    title?: string;
                    imageinfo?: Array<{
                      url?: string;
                      thumburl?: string;
                      descriptionurl?: string;
                      mime?: string;
                      width?: number;
                      height?: number;
                    }>;
                  }
                >;
              };
            };

            const pages = Object.values(data.query?.pages ?? {}).sort(
              (a, b) => (a.index ?? 999) - (b.index ?? 999)
            );

            for (const page of pages) {
              const info = page.imageinfo?.[0];
              if (!info) continue;
              const mime = info.mime || '';
              if (!allowedMimes.has(mime)) continue;
              if ((info.width ?? 0) < 300 || (info.height ?? 0) < 200) continue;
              const chosenUrl = info.thumburl || info.url;
              if (!chosenUrl) continue;

              const cleanTitle = (page.title || '')
                .replace(/^File:/i, '')
                .replace(/\.[^.]+$/, '')
                .replace(/_/g, ' ')
                .trim();
              const pageUrl =
                info.descriptionurl ||
                `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title || '')}`;

              return {
                imageUrl: chosenUrl,
                mimeType: mime,
                title: cleanTitle || query,
                pageUrl,
              };
            }
          } catch (err) {
            if (imageAbort.signal.aborted) {
              throw err;
            }
          }
        }
      }
      return null;
    };

    try {
      appendServerLog('INFO', 'image_request_start', {
        model: activeImageModel,
        aspectRatio,
        promptLength: cleanedPrompt.length,
      });

      let base64Image: string | null = null;
      let mimeType = 'image/png';
      let modelTextNote = '';
      let lastImageError: unknown = null;
      let shouldFallbackToWikimedia = Date.now() < geminiImageQuotaBlockedUntil;

      if (!shouldFallbackToWikimedia) {
        for (let idx = 0; idx < IMAGE_MODELS.length; idx++) {
          if (clientClosed) return;
          const candidateModel = IMAGE_MODELS[idx];
          activeImageModel = candidateModel;

          try {
            const response = await ai.models.generateContent({
              model: candidateModel,
              contents: {
                parts: [
                  {
                    text: cleanedPrompt,
                  },
                ],
              },
              config: {
                imageConfig: {
                  aspectRatio,
                },
                abortSignal: imageAbort.signal,
              },
            });

            if (clientClosed) {
              return;
            }

            for (const part of response.candidates?.[0]?.content?.parts ?? []) {
              if (part.inlineData?.data && !base64Image) {
                base64Image = part.inlineData.data;
                if (part.inlineData.mimeType) {
                  mimeType = part.inlineData.mimeType;
                }
              } else if (part.text) {
                modelTextNote += part.text;
              }
            }

            if (!base64Image) {
              throw new Error(`No image data returned from ${candidateModel}`);
            }
            break;
          } catch (err) {
            lastImageError = err;
            if (clientClosed) return;
            const mappedAttempt = mapGeminiErrorMessage(err, candidateModel);
            const isQuotaOrAccess =
              mappedAttempt.status === 429 ||
              mappedAttempt.status === 403 ||
              mappedAttempt.detail.toLowerCase().includes('resource_exhausted') ||
              mappedAttempt.detail.toLowerCase().includes('quota') ||
              mappedAttempt.detail.toLowerCase().includes('permission_denied');

            if (isQuotaOrAccess) {
              geminiImageQuotaBlockedUntil = Date.now() + 5 * 60 * 1000;
              shouldFallbackToWikimedia = true;
              appendServerLog('INFO', 'image_fallback_wikimedia', {
                reasonStatus: mappedAttempt.status,
                model: candidateModel,
              });
              break;
            }

            const shouldTryNext =
              idx < IMAGE_MODELS.length - 1 &&
              (mappedAttempt.status === 503 ||
                mappedAttempt.status === 504 ||
                mappedAttempt.status === 404);

            if (shouldTryNext) {
              appendServerLog('INFO', 'image_model_fallback', {
                failedModel: candidateModel,
                status: mappedAttempt.status,
                nextModel: IMAGE_MODELS[idx + 1],
              });
              continue;
            }
            throw err;
          }
        }
      } else {
        appendServerLog('INFO', 'image_fallback_wikimedia', {
          reasonStatus: 429,
          cachedCooldown: true,
        });
      }

      if (base64Image) {
        let replyText =
          basaStyle === 'lemes'
            ? `Mangga, Baraya! Ieu gambar **${cleanedPrompt}** anu parantos didamelkeun ku abdi. Mugi cocog sareng kahoyong salira.`
            : `Mangga, Baraya! Ieu gambar **${cleanedPrompt}** anu geus dijieunkeun ku kuring. Mugi cocog jeung kahayang anjeun.`;
        const generatedCaption = await generateTextWithFallback(
          `Pamaké nembé ménta dijieunkeun gambar: "${userRequest.slice(0, 300)}". Gambar geus réngsé dijieun.${modelTextNote ? ` Catetan visual: ${modelTextNote.slice(0, 200)}` : ''} Tulis 1–2 kalimah waleran pondok anu haneut jeung sopan dina ${basaStyle === 'lemes' ? 'Basa Sunda Lemes' : 'Basa Sunda Loma'} pikeun ngenalkeun gambar éta (ulah maké markdown gambar atawa link).`,
          { systemInstruction: imageSystemInstruction }
        );
        if (generatedCaption) {
          replyText = generatedCaption;
        }

        if (clientClosed) {
          return;
        }

        const imageUrl = `data:${mimeType};base64,${base64Image}`;
        appendServerLog('INFO', 'image_request_done', {
          model: activeImageModel,
          basaStyle,
          mimeType,
          aspectRatio,
          base64Length: base64Image.length,
          durationMs: Date.now() - requestStartedAt,
        });

        res.json({
          imageUrl,
          mimeType,
          replyText,
          model: activeImageModel,
        });
        return;
      }

      if (shouldFallbackToWikimedia) {
        const searchQueries = await extractWikimediaQueries();
        const wikiResult = await searchWikimediaCommonsImage(searchQueries);

        if (clientClosed) {
          return;
        }

        if (wikiResult) {
          let replyText =
            basaStyle === 'lemes'
              ? `Mangga, Baraya! Ieu poto **${wikiResult.title}** anu tiasa ku abdi pilarian ti Wikimedia Commons pikeun ngagambarkeun "${cleanedPrompt}". Mugi tiasa masihan gambaran anu jelas sareng mangpaat!`
              : `Mangga, Baraya! Ieu poto **${wikiResult.title}** anu geus kapanggih ti Wikimedia Commons keur ngagambarkeun "${cleanedPrompt}". Mugi bisa méré gambaran nu jelas jeung mangpaat!`;
          const explanation = await generateTextWithFallback(
            `Pamaké nembé ménta gambar ngeunaan: "${userRequest.slice(0, 300)}". Abdi geus manggihan poto nyata ti Wikimedia Commons nu judulna "${wikiResult.title}". Tuliskeun penjelasan anu haneut, sopan, tur informatif (2–3 kalimah) dina ${basaStyle === 'lemes' ? 'Basa Sunda Lemes' : 'Basa Sunda Loma'} pikeun ngenalkeun poto éta jeung ngajelaskeun singget ngeunaan subjekna (ulah maké markdown gambar atawa URL).`,
            { systemInstruction: imageSystemInstruction }
          );
          if (explanation) {
            replyText = explanation;
          }

          if (clientClosed) {
            return;
          }

          appendServerLog('INFO', 'image_request_done', {
            model: 'wikimedia-commons',
            query: searchQueries[0] ?? cleanedPrompt,
            title: wikiResult.title,
            mimeType: wikiResult.mimeType,
            durationMs: Date.now() - requestStartedAt,
          });

          res.json({
            imageUrl: wikiResult.imageUrl,
            mimeType: wikiResult.mimeType,
            replyText,
            model: 'wikimedia-commons',
            sourceLabel: 'Wikimedia Commons',
            sourceUrl: wikiResult.pageUrl,
          });
          return;
        }
      }

      throw lastImageError ?? new Error('Teu kapanggih gambar nu cocog pikeun paménta ieu.');
    } catch (err) {
      if (clientClosed) {
        return;
      }
      const mapped = mapGeminiErrorMessage(err, activeImageModel);
      const isPaidKeyIssue =
        mapped.status === 429 ||
        mapped.status === 403 ||
        mapped.detail.toLowerCase().includes('resource_exhausted') ||
        mapped.detail.toLowerCase().includes('quota') ||
        mapped.detail.toLowerCase().includes('permission_denied');

      const errorMessage = isPaidKeyIssue
        ? 'Hapunten, kuota generator gambar Gemini nuju teu sayogi samentawis sareng poto cadangan ti Wikimedia Commons teu acan kapanggih pikeun kecap konci ieu. Mangga cobian kecap konci nu langkung umum atawa aktipkeun billing Gemini API dina Settings > Secrets.'
        : mapped.message;

      appendServerLog('ERROR', 'image_request_failed', {
        model: activeImageModel,
        status: mapped.status,
        detail: mapped.detail,
        durationMs: Date.now() - requestStartedAt,
      });

      res.status(mapped.status).json({
        error: errorMessage,
        detail: mapped.detail,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Baraya server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

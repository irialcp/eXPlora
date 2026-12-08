import { z } from 'zod';
import { EVENT_CATEGORIES, type ExtractedAiEvent } from '@explora/shared';
import { env } from '../config/env';

const GEMINI_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_DURATION_MS = 3 * 60 * 60 * 1000;

export interface ExtractEventInput {
  text?: string;
  imageBase64?: string;
  imageMimeType?: string;
  cityHint?: string;
}

const rawAiOutputSchema = z.object({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  category: z.enum(EVENT_CATEGORIES),
  venueName: z.string().trim().min(1),
  address: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  city: z.string().trim().min(1).optional(),
  startTimeIso: z.string().trim().min(1),
  endTimeIso: z.string().trim().nullable().optional(),
});

interface GeminiPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    message?: string;
  };
}

function stripDataUrlPrefix(rawBase64: string, fallbackMimeType: string): {
  data: string;
  mimeType: string;
} {
  const match = rawBase64.match(/^data:([^;]+);base64,(.+)$/s);
  if (match) {
    return {
      mimeType: match[1].trim(),
      data: match[2].trim(),
    };
  }
  return {
    mimeType: fallbackMimeType,
    data: rawBase64.trim(),
  };
}

function parseJsonObjectFromModelText(rawText: string): unknown {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

export async function extractEventFromPost(input: ExtractEventInput): Promise<ExtractedAiEvent> {
  if (!env.geminiApiKey) {
    throw new Error('GEMINI_API_KEY non configurata in apps/backend/.env.');
  }

  const defaultCity = input.cityHint?.trim() || 'Catania';
  const now = new Date();
  const todayRome = new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome',
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(now);

  const systemPrompt = [
    'Sei un estrattore strutturato di eventi urbani da post e locandine Instagram.',
    `Data e ora attuale (Europe/Rome): ${todayRome} (ISO: ${now.toISOString()}).`,
    `Città predefinita se non specificata nel testo/locandina: ${defaultCity}.`,
    'Restituisci ESCLUSIVAMENTE un oggetto JSON valido (nessun testo extra, nessun markdown) con esattamente questi campi:',
    '- "title": string (titolo pulito e conciso dell\'evento)',
    '- "description": string (massimo 2 frasi pulite in italiano, senza hashtag o spam)',
    '- "category": uno tra "concert" | "museum" | "nightlife" | "venue"',
    '- "venueName": string (nome reale del locale, teatro, piazza o museo)',
    '- "address": string | null (indirizzo stradale se presente, altrimenti null)',
    `- "city": string (città dell'evento, default "${defaultCity}")`,
    '- "startTimeIso": string (data e ora ISO 8601 con offset Europe/Rome, es. "2026-12-12T21:30:00+01:00"; se manca l\'anno usa l\'anno corrente o successivo coerente con la data odierna)',
    '- "endTimeIso": string | null (ISO 8601 con offset Europe/Rome se indicata, altrimenti null)',
  ].join('\n');

  const parts: GeminiPart[] = [{ text: systemPrompt }];

  if (input.text?.trim()) {
    parts.push({
      text: `Testo / caption del post Instagram:\n"""\n${input.text.trim()}\n"""`,
    });
  }

  if (input.imageBase64?.trim()) {
    const normalized = stripDataUrlPrefix(
      input.imageBase64,
      input.imageMimeType?.trim() || 'image/jpeg'
    );
    parts.push({
      inlineData: {
        mimeType: normalized.mimeType,
        data: normalized.data,
      },
    });
  }

  const endpoint = `${GEMINI_API_BASE_URL}/${encodeURIComponent(env.geminiModel)}:generateContent`;
  const response = await fetch(`${endpoint}?key=${encodeURIComponent(env.geminiApiKey)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        },
      }),
      signal: AbortSignal.timeout(30000),
    }
  );

  const payload = (await response.json().catch(() => null)) as GeminiResponse | null;
  if (!response.ok) {
    const apiMsg = payload?.error?.message || `HTTP ${response.status}`;
    throw new Error(`Errore Gemini API: ${apiMsg}`);
  }

  const textOutput = payload?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
    .trim();

  if (!textOutput) {
    throw new Error('Gemini non ha restituito contenuto testuale.');
  }

  let parsedJson: unknown;
  try {
    parsedJson = parseJsonObjectFromModelText(textOutput);
  } catch {
    throw new Error('Output Gemini non è un JSON valido.');
  }

  const validated = rawAiOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    const details = validated.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Output Gemini non conforme allo schema atteso: ${details}`);
  }

  const data = validated.data;
  const startDate = new Date(data.startTimeIso);
  if (Number.isNaN(startDate.getTime())) {
    throw new Error(`startTimeIso non valida: ${data.startTimeIso}`);
  }

  let endDate = data.endTimeIso ? new Date(data.endTimeIso) : null;
  if (!endDate || Number.isNaN(endDate.getTime()) || endDate.getTime() <= startDate.getTime()) {
    endDate = new Date(startDate.getTime() + DEFAULT_DURATION_MS);
  }

  return {
    title: data.title,
    description: data.description,
    category: data.category,
    venueName: data.venueName,
    address: data.address ?? null,
    city: data.city || defaultCity,
    startTimeIso: startDate.toISOString(),
    endTimeIso: endDate.toISOString(),
  };
}

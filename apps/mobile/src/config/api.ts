import type { ApiErrorResponse } from '@explora/shared';

const rawApiUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

if (!rawApiUrl) {
  console.warn(
    '[api] EXPO_PUBLIC_API_URL non impostata in apps/mobile/.env. Uso fallback http://localhost:4000 (valido solo su simulatore iOS, su iPhone reale usa l\'IP locale del Mac).'
  );
}

export const API_BASE_URL = (rawApiUrl || 'http://localhost:4000').replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  code?: string;
  distanceMeters?: number;

  constructor(message: string, status: number, code?: string, distanceMeters?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.distanceMeters = distanceMeters;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(
      `Impossibile contattare il backend (${API_BASE_URL}). Verifica che il server sia avviato e che EXPO_PUBLIC_API_URL punti all'IP del Mac.`,
      0,
      'NETWORK_ERROR'
    );
  }

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errBody = parsed as Partial<ApiErrorResponse> | null;
    throw new ApiError(
      errBody?.error || `Errore HTTP ${response.status}`,
      response.status,
      errBody?.code,
      errBody?.distanceMeters
    );
  }

  return parsed as T;
}

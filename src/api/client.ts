/**
 * CRM müşteri API istemcisi (docs/API_SOZLESMESI.md).
 *
 * İki kip var:
 *  - live: gerçek CRM (`extra.apiBaseUrl`)
 *  - demo: telefonda örnek verilerle çalışır (src/api/demo.ts). App Store
 *    incelemesi ve CRM tarafı canlıya çıkmadan önceki denemeler için;
 *    demo hesabıyla giriş yapılınca açılır, başka hiçbir yerden açılmaz.
 */
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';

import { demoRequest } from './demo';
import type { Belonging } from './types';
import { safeFileName, withExtension } from '../utils/openFile';

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Mode = 'live' | 'demo';

const extra = (Constants.expoConfig?.extra ?? {}) as { apiBaseUrl?: string };
export const API_BASE_URL = (extra.apiBaseUrl ?? '').replace(/\/+$/, '');

export const DEMO_EMAIL = 'demo@anadolubirliksigorta.com.tr';

let token: string | null = null;
let mode: Mode = 'live';
let onUnauthorized: (() => void) | null = null;

export function setSession(t: string | null, m: Mode = 'live') {
  token = t;
  mode = m;
}
export function getMode(): Mode {
  return mode;
}
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

const TIMEOUT_MS = 30_000;
/** Fiyat motoru SBM/Tramer sorgusu yapar; 2 dakikayı bulabilir. */
const QUOTE_TIMEOUT_MS = 160_000;

export async function api<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  if (mode === 'demo') {
    try {
      return await demoRequest<T>(method, path, body);
    } catch (e) {
      const err = e as Error & { status?: number; code?: string };
      throw new ApiError(err.message, err.status ?? 400, err.code);
    }
  }
  if (!API_BASE_URL) {
    throw new ApiError('Sunucu adresi yapılandırılmamış.', 0);
  }

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    path.startsWith('quote') && method === 'POST' ? QUOTE_TIMEOUT_MS : TIMEOUT_MS,
  );

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/${path.replace(/^\/+/, '')}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError';
    throw new ApiError(
      aborted ? 'Sunucu zamanında yanıt vermedi. Lütfen tekrar deneyin.' : 'İnternet bağlantınızı kontrol edin.',
      0,
    );
  } finally {
    clearTimeout(timeout);
  }

  let json: { success?: boolean; data?: T; message?: string; code?: string } | null = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  if (res.status === 401) {
    // Giriş isteğinin 401'i "hatalı şifre"dir; oturum düşürme yalnız oturumluyken
    if (token && onUnauthorized) onUnauthorized();
    throw new ApiError(json?.message ?? 'Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.', 401, json?.code);
  }
  if (!res.ok || !json || json.success === false) {
    throw new ApiError(json?.message ?? 'Beklenmeyen bir hata oluştu.', res.status, json?.code);
  }
  return json.data as T;
}

/**
 * Poliçe belgesini (PDF) yetkili istekle önbelleğe indirir ve yerel
 * dosyayı döner; `shareId` verilirse paylaşılan poliçeden. Demo kipinde örnek bir PDF yoktur; çağıran yer uyarır.
 */
export async function downloadDocument(policyId: number, docId: number, name: string, shareId?: number): Promise<File> {
  if (mode === 'demo') {
    throw new ApiError('Demo hesabında örnek belge bulunmuyor.', 0);
  }
  const safe = safeFileName(name);
  const base = shareId ? `sharing/${shareId}/policies` : 'policies';
  const target = new File(Paths.cache, `${policyId}-${docId}-${safe}${safe.toLowerCase().endsWith('.pdf') ? '' : '.pdf'}`);
  try {
    return await File.downloadFileAsync(`${API_BASE_URL}/${base}/${policyId}/documents/${docId}`, target, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      idempotent: true,
    });
  } catch {
    throw new ApiError('Belge indirilemedi. Lütfen tekrar deneyin.', 0);
  }
}

type Upload = { uri: string; name: string; mime: string };

/** Dosya yükleme (multipart/form-data). Demo kipinde telefonda saklanır. */
async function upload<T>(path: string, file: Upload, fields: Record<string, string>): Promise<T> {
  if (mode === 'demo') {
    try {
      return await demoRequest<T>('POST', path, { name: file.name, mime: file.mime, uri: file.uri, ...fields });
    } catch (e) {
      const err = e as Error & { status?: number; code?: string };
      throw new ApiError(err.message, err.status ?? 400, err.code);
    }
  }
  const form = new FormData();
  // React Native FormData dosyayı {uri, name, type} nesnesiyle alır
  form.append('file', { uri: file.uri, name: file.name, type: file.mime } as unknown as Blob);
  for (const [k, v] of Object.entries(fields)) form.append(k, v);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/${path}`, {
      method: 'POST',
      headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: form,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError('Dosya yüklenemedi. İnternet bağlantınızı kontrol edin.', 0);
  } finally {
    clearTimeout(timeout);
  }
  let json: { success?: boolean; data?: unknown; message?: string; code?: string } | null = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  if (res.status === 401 && token && onUnauthorized) onUnauthorized();
  if (!res.ok || !json || json.success === false) {
    throw new ApiError(json?.message ?? 'Dosya yüklenemedi.', res.status, json?.code);
  }
  return json.data as T;
}

export const uploadDocument = (file: Upload, docType: string, title?: string) =>
  upload<unknown>('documents', file, { doc_type: docType, ...(title ? { title } : {}) });

export const uploadBelongingPhoto = (id: number, file: Upload, kind: 'item' | 'invoice') =>
  upload<Belonging>(`belongings/${id}/photos`, file, { kind });

/** Oturum isteyen görsel — expo-image kaynağı */
export const authImage = (path: string) => ({ uri: `${API_BASE_URL}/${path}`, headers: token ? { Authorization: `Bearer ${token}` } : undefined });

/** Yüklenmiş belgeyi indirip yerel dosya olarak döner (önizleme için) */
export async function downloadCustomerDocument(id: number, name: string, mime: string): Promise<File> {
  if (mode === 'demo') throw new ApiError('Demo hesabında belge önizlemesi yok.', 0);
  const safe = withExtension(safeFileName(name), mime);
  const target = new File(Paths.cache, `doc-${id}-${safe}`);
  try {
    return await File.downloadFileAsync(`${API_BASE_URL}/documents/${id}`, target, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      idempotent: true,
    });
  } catch {
    throw new ApiError('Belge açılamadı. Lütfen tekrar deneyin.', 0);
  }
}

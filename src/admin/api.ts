// Klien API CMS (`/api/cms/*`, spesifikasi induk §11). Setiap fungsi mengembalikan `ApiResult` dan tidak pernah
// melempar error, supaya layar cukup memeriksa `ok` dan `kind`.
import { migrateContent, validateContent, type Photo, type PortfolioContent } from '../../shared';
import { T } from './text';

export type ApiFailureKind = 'unauthorized' | 'conflict' | 'invalid' | 'rateLimited' | 'notConfigured' | 'network' | 'server';
export type ApiFailure = { ok: false; kind: ApiFailureKind; message: string };
export type ApiResult<T> = { ok: true; value: T } | ApiFailure;

export interface CmsStatus {
  writable: boolean;
  authenticated: boolean;
  supportContact: string;
  missingConfig?: string[];
}

export interface UploadVariants {
  lg: Blob;
  md: Blob;
  sm: Blob;
  ext: 'webp' | 'jpg';
  w: number;
  h: number;
  mdWidth: number;
  smWidth: number;
  color: string;
}

export interface MediaItem {
  id: string;
  bytes: number;
  referenced: boolean;
  historyOnly: boolean;
}

export interface MediaList {
  items: MediaItem[];
  count: number;
  totalBytes: number;
  maxPhotos: number;
  truncated: boolean;
  contentReadable: boolean;
  starterReadable: boolean;
}

export interface HistoryVersion {
  id: string;
  savedAt: string;
}

const KIND_BY_STATUS: Record<number, ApiFailureKind> = {
  400: 'invalid',
  401: 'unauthorized',
  409: 'conflict',
  422: 'invalid',
  429: 'rateLimited',
  503: 'notConfigured',
};

function failure(kind: ApiFailureKind, message: string): ApiFailure {
  return { ok: false, kind, message };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return JSON.parse(await response.text());
  } catch {
    return null;
  }
}

function errorMessage(body: unknown): string | null {
  if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') return body.error;
  return null;
}

interface Request {
  method?: 'GET' | 'POST';
  json?: unknown;
  form?: FormData;
  headers?: Record<string, string>;
}

/** Fetch satu endpoint; respons 2xx dikembalikan apa adanya, selain itu dipetakan ke `ApiFailure`. */
async function call(url: string, req: Request = {}): Promise<{ ok: true; response: Response } | ApiFailure> {
  const headers = new Headers(req.headers);
  let body: BodyInit | undefined;
  if (req.json !== undefined) {
    headers.set('Content-Type', 'application/json');
    body = JSON.stringify(req.json);
  } else if (req.form) {
    body = req.form;
  }
  let response: Response;
  try {
    response = await fetch(url, {
      method: req.method ?? 'GET',
      headers,
      body,
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    return failure('network', T.networkError);
  }
  if (response.ok) return { ok: true, response };
  const kind = KIND_BY_STATUS[response.status] ?? 'server';
  return failure(kind, errorMessage(await readJson(response)) ?? T.serverError);
}

async function callJson<T>(url: string, req: Request, pick: (body: Record<string, unknown>) => T | null): Promise<ApiResult<T>> {
  const result = await call(url, req);
  if (!result.ok) return result;
  const body = await readJson(result.response);
  const value = body && typeof body === 'object' ? pick(body as Record<string, unknown>) : null;
  return value === null ? failure('server', T.invalidResponse) : { ok: true, value };
}

/**
 * Batas jumlah foto ditegakkan server (`MAX_PHOTOS` bisa berbeda per situs), jadi validasi di admin tidak memakai
 * batas bawaan 200 yang bisa lebih kecil dari batas server.
 */
export const CLIENT_MAX_PHOTOS = 100_000;

function contentFrom(raw: unknown): { ok: true; content: PortfolioContent } | { ok: false; error: string } {
  const migrated = migrateContent(raw);
  if (!migrated.ok) return migrated;
  return validateContent(migrated.content, { maxPhotos: CLIENT_MAX_PHOTOS });
}

export function getStatus(): Promise<ApiResult<CmsStatus>> {
  return callJson('/api/cms/status', {}, (b) => ({
    writable: b.writable === true,
    authenticated: b.authenticated === true,
    supportContact: typeof b.supportContact === 'string' ? b.supportContact : '',
    ...(Array.isArray(b.missingConfig) ? { missingConfig: b.missingConfig.filter((x): x is string => typeof x === 'string') } : {}),
  }));
}

export async function login(passcode: string): Promise<ApiResult<void>> {
  const result = await call('/api/cms/auth', { method: 'POST', json: { passcode } });
  return result.ok ? { ok: true, value: undefined } : result;
}

export async function logout(): Promise<ApiResult<void>> {
  const result = await call('/api/cms/logout', { method: 'POST', json: {} });
  return result.ok ? { ok: true, value: undefined } : result;
}

export async function loadContent(): Promise<ApiResult<{ content: PortfolioContent; etag: string }>> {
  const result = await call('/api/cms/content');
  if (!result.ok) return result;
  const etag = result.response.headers.get('X-Content-Etag') ?? result.response.headers.get('ETag') ?? '';
  const parsed = contentFrom(await readJson(result.response));
  if (!parsed.ok || etag === '') return failure('server', T.invalidResponse);
  return { ok: true, value: { content: parsed.content, etag } };
}

export function saveContent(content: PortfolioContent, etag: string): Promise<ApiResult<{ etag: string }>> {
  return callJson('/api/cms/content', { method: 'POST', json: content, headers: { 'If-Match': etag } }, (b) =>
    typeof b.etag === 'string' ? { etag: b.etag } : null,
  );
}

export function uploadPhoto(v: UploadVariants): Promise<ApiResult<Photo>> {
  const form = new FormData();
  form.append('lg', v.lg, `lg.${v.ext}`);
  form.append('md', v.md, `md.${v.ext}`);
  form.append('sm', v.sm, `sm.${v.ext}`);
  form.append('ext', v.ext);
  form.append('w', String(v.w));
  form.append('h', String(v.h));
  form.append('mdWidth', String(v.mdWidth));
  form.append('smWidth', String(v.smWidth));
  form.append('color', v.color);
  return callJson('/api/cms/upload', { method: 'POST', form }, (b) =>
    b.photo && typeof b.photo === 'object' ? (b.photo as Photo) : null,
  );
}

export function listMedia(): Promise<ApiResult<MediaList>> {
  return callJson('/api/cms/media', {}, (b) => (Array.isArray(b.items) ? (b as unknown as MediaList) : null));
}

export function deleteMedia(ids: string[]): Promise<ApiResult<{ deleted: string[]; skipped: string[] }>> {
  return callJson('/api/cms/media/delete', { method: 'POST', json: { ids } }, (b) =>
    Array.isArray(b.deleted) && Array.isArray(b.skipped) ? { deleted: b.deleted as string[], skipped: b.skipped as string[] } : null,
  );
}

export function listHistory(): Promise<ApiResult<HistoryVersion[]>> {
  return callJson('/api/cms/history', {}, (b) => (Array.isArray(b.versions) ? (b.versions as HistoryVersion[]) : null));
}

export async function loadHistoryVersion(id: string): Promise<ApiResult<PortfolioContent>> {
  const result = await call(`/api/cms/history/${encodeURIComponent(id)}`);
  if (!result.ok) return result;
  const parsed = contentFrom(await readJson(result.response));
  return parsed.ok ? { ok: true, value: parsed.content } : failure('invalid', `${T.historyInvalid}${parsed.error}`);
}

export function resetContent(): Promise<ApiResult<{ etag: string }>> {
  return callJson('/api/cms/reset', { method: 'POST', json: { confirm: 'RESET' } }, (b) =>
    typeof b.etag === 'string' ? { etag: b.etag } : null,
  );
}

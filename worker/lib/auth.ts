// Sesi, passcode, dan rate limit login. Port dari WP01 `functions/_shared/cms.ts`, dengan perubahan:
// tanpa fallback secret dari passcode, secret kosong tidak pernah mengautentikasi, kunci rate limit
// berupa hash IP, dan Map penghitung dibatasi jumlah entrinya.
import type { Env } from '../env';

export const SESSION_COOKIE_NAME = 'wp02_cms_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 8;

export const AUTH_WINDOW_MS = 15 * 60 * 1000;
export const AUTH_MAX_FAILURES = 10;
/** Batas entri Map penghitung per isolate, agar banyak IP berbeda tidak menghabiskan memori. */
export const AUTH_MAX_TRACKED_CLIENTS = 1000;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

/** Nilai config/secret yang sudah di-trim. Saat runtime secret bisa `undefined` walau tipenya `string`. */
function configValue(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Nama config CMS yang belum dipasang (hanya nama, tidak pernah nilainya). */
export function missingCmsConfig(env: Env): string[] {
  const missing: string[] = [];
  if (!env.CMS_BUCKET) missing.push('CMS_BUCKET');
  if (!configValue(env.CMS_PASSCODE)) missing.push('CMS_PASSCODE');
  if (!configValue(env.CMS_SESSION_SECRET)) missing.push('CMS_SESSION_SECRET');
  return missing;
}

/** Passcode yang dipasang, atau `''` bila tidak ada. */
export function configuredPasscode(env: Env): string {
  return configValue(env.CMS_PASSCODE);
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/** Decode base64url yang kanonis saja, supaya satu token tidak punya banyak ejaan yang sama-sama sah. */
function fromBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    return null;
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return toBase64Url(bytes) === value ? bytes : null;
}

/** Nilai cookie `name` pertama di header `Cookie`, atau `null`. */
function readCookie(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex !== -1 && part.slice(0, eqIndex).trim() === name) return part.slice(eqIndex + 1).trim();
  }
  return null;
}

/**
 * Kunci HMAC sesi dari `CMS_SESSION_SECRET`. `null` bila salah satu secret CMS kosong:
 * tanpa passcode tidak ada yang boleh masuk, dan secret kosong tidak pernah menandatangani apa pun.
 */
async function getSessionHmacKey(env: Env): Promise<CryptoKey | null> {
  const secret = configValue(env.CMS_SESSION_SECRET);
  if (!secret || !configValue(env.CMS_PASSCODE)) return null;
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(secret));
  return crypto.subtle.importKey('raw', digest, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

/** SHA-256 kedua sisi lalu `timingSafeEqual`; kedua digest selalu 32 byte. Passcode kosong selalu ditolak. */
export async function verifyPasscodeConstantTime(candidate: string, expected: string): Promise<boolean> {
  if (!expected) return false;
  const [candHash, expHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', textEncoder.encode(candidate)),
    crypto.subtle.digest('SHA-256', textEncoder.encode(expected)),
  ]);
  return crypto.subtle.timingSafeEqual(candHash, expHash);
}

/** Token `payload.signature` (base64url). Payload: versi, kedaluwarsa, dan nonce acak. `null` bila config belum lengkap. */
export async function createSignedSessionToken(env: Env): Promise<string | null> {
  const key = await getSessionHmacKey(env);
  if (!key) return null;
  const nonce = toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
  const payloadB64 = toBase64Url(
    textEncoder.encode(JSON.stringify({ v: 1, exp: Date.now() + SESSION_TTL_SECONDS * 1000, n: nonce })),
  );
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payloadB64));
  return `${payloadB64}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function isAuthenticatedRequest(req: Request, env: Env): Promise<boolean> {
  const key = await getSessionHmacKey(env);
  if (!key) return false;

  const token = readCookie(req.headers.get('Cookie'), SESSION_COOKIE_NAME);
  if (!token) return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;

  const payloadB64 = token.slice(0, dotIdx);
  const sigBytes = fromBase64Url(token.slice(dotIdx + 1));
  if (!sigBytes) return false;
  const validSig = await crypto.subtle.verify('HMAC', key, sigBytes, textEncoder.encode(payloadB64));
  if (!validSig) return false;

  const payloadBytes = fromBase64Url(payloadB64);
  if (!payloadBytes) return false;
  try {
    const parsed: unknown = JSON.parse(textDecoder.decode(payloadBytes));
    if (typeof parsed !== 'object' || parsed === null || !('v' in parsed) || !('exp' in parsed)) return false;
    return parsed.v === 1 && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

/** `Secure` hanya bila request https (dev lokal memakai http). `maxAge = 0` menghapus cookie. */
export function buildSessionCookieHeader(req: Request, token: string, maxAge: number): string {
  const parts = [`${SESSION_COOKIE_NAME}=${token}`, 'HttpOnly', 'Path=/api/cms', 'SameSite=Strict', `Max-Age=${maxAge}`];
  if (new URL(req.url).protocol === 'https:') parts.push('Secure');
  return parts.join('; ');
}

// ---------------------------------------------------------------------------------------------
// Rate limit login gagal. State modul yang disengaja (Aturan Workers): hanya hash kunci klien dan
// hitungan. Best-effort, karena tiap isolate punya Map sendiri; pertahanan utama tetap passcode acak
// yang panjang.

interface FailureRecord {
  count: number;
  resetAt: number;
}

const authFailures = new Map<string, FailureRecord>();

async function sha256Hex(value: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', textEncoder.encode(value)));
  let hex = '';
  for (const byte of digest) hex += byte.toString(16).padStart(2, '0');
  return hex;
}

/** Kunci klien = SHA-256 hex dari `CF-Connecting-IP`; tanpa header itu `'client'`. IP mentah tidak pernah disimpan. */
export async function getClientKey(req: Request): Promise<string> {
  const ip = req.headers.get('CF-Connecting-IP')?.trim();
  return ip ? sha256Hex(ip) : 'client';
}

export function checkAuthRateLimit(clientKey: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const record = authFailures.get(clientKey);
  if (!record || record.resetAt <= now) {
    authFailures.delete(clientKey);
    return { allowed: true, retryAfterSec: 0 };
  }
  if (record.count >= AUTH_MAX_FAILURES) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((record.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

/** Sebelum menambah kunci baru saat Map penuh: buang entri kedaluwarsa dulu, lalu yang paling lama. */
function makeRoomForNewClient(now: number): void {
  if (authFailures.size < AUTH_MAX_TRACKED_CLIENTS) return;
  for (const [key, record] of authFailures) {
    if (record.resetAt <= now) authFailures.delete(key);
  }
  while (authFailures.size >= AUTH_MAX_TRACKED_CLIENTS) {
    const oldest = authFailures.keys().next();
    if (oldest.done) break;
    authFailures.delete(oldest.value);
  }
}

export function recordAuthFailure(clientKey: string): void {
  const now = Date.now();
  const record = authFailures.get(clientKey);
  if (record && record.resetAt > now) {
    record.count += 1;
    return;
  }
  // Hapus lalu sisipkan ulang, supaya urutan Map tetap urutan awal jendela (yang paling lama di depan).
  authFailures.delete(clientKey);
  makeRoomForNewClient(now);
  authFailures.set(clientKey, { count: 1, resetAt: now + AUTH_WINDOW_MS });
}

export function clearAuthFailures(clientKey: string): void {
  authFailures.delete(clientKey);
}

/** Jumlah klien yang sedang dilacak di isolate ini. Untuk tes dan diagnosis; tidak mengubah state. */
export function trackedAuthClientCount(): number {
  return authFailures.size;
}

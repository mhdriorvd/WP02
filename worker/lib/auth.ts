// Sesi, passcode, dan rate limit login. Port dari WP01 `functions/_shared/cms.ts`, dengan perubahan:
// tanpa fallback secret dari passcode, secret kosong/pendek/contoh tidak pernah mengautentikasi, kunci sesi
// ikut terikat ke passcode, login hanya lewat https di luar dev lokal, kunci rate limit berupa HMAC dari
// IP (/64 untuk IPv6), dan Map penghitung dibatasi jumlah entrinya.
import type { Env } from '../env';

export const SESSION_COOKIE_NAME = 'wp02_cms_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 8;

export const AUTH_WINDOW_MS = 15 * 60 * 1000;
export const AUTH_MAX_FAILURES = 10;
/** Batas entri Map penghitung per isolate, agar banyak IP berbeda tidak menghabiskan memori. */
export const AUTH_MAX_TRACKED_CLIENTS = 1000;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export const MIN_PASSCODE_LENGTH = 12;
export const MIN_SESSION_SECRET_LENGTH = 32;
/** Nilai di `.dev.vars.example`. Repo-nya publik, jadi nilai ini diperlakukan sama dengan belum dipasang. */
const EXAMPLE_SECRET_VALUES: ReadonlySet<string> = new Set([
  'ganti-passcode-lokal',
  'ganti-dengan-32-karakter-acak-atau-lebih',
]);

/** Nilai config/secret yang sudah di-trim. Saat runtime secret bisa `undefined` walau tipenya `string`. */
function configValue(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Secret yang layak dipakai, atau `''` bila kosong, terlalu pendek, atau masih nilai contoh (gagal tertutup). */
function usableSecret(value: string | undefined, minLength: number): string {
  const v = configValue(value);
  return v.length >= minLength && !EXAMPLE_SECRET_VALUES.has(v) ? v : '';
}

function sessionSecret(env: Env): string {
  return usableSecret(env.CMS_SESSION_SECRET, MIN_SESSION_SECRET_LENGTH);
}

/** Nama config CMS yang belum dipasang atau terlalu lemah (hanya nama, tidak pernah nilainya). */
export function missingCmsConfig(env: Env): string[] {
  const missing: string[] = [];
  if (!env.CMS_BUCKET) missing.push('CMS_BUCKET');
  if (!configuredPasscode(env)) missing.push('CMS_PASSCODE');
  if (!sessionSecret(env)) missing.push('CMS_SESSION_SECRET');
  return missing;
}

/** Passcode yang dipasang, atau `''` bila tidak ada, < 12 karakter, atau masih nilai contoh. */
export function configuredPasscode(env: Env): string {
  return usableSecret(env.CMS_PASSCODE, MIN_PASSCODE_LENGTH);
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
 * Kunci HMAC sesi = SHA-256(`CMS_SESSION_SECRET` || 0x00 || SHA-256(passcode)). Karena passcode ikut
 * menentukan kunci, mengganti `CMS_PASSCODE` (misalnya setelah bocor) langsung mengeluarkan semua sesi.
 * `null` bila salah satu secret CMS tidak layak: tanpa passcode tidak ada yang boleh masuk, dan secret
 * kosong tidak pernah menandatangani apa pun.
 */
async function getSessionHmacKey(env: Env): Promise<CryptoKey | null> {
  const secret = sessionSecret(env);
  const passcode = configuredPasscode(env);
  if (!secret || !passcode) return null;
  const secretBytes = textEncoder.encode(secret);
  const passcodeHash = new Uint8Array(await crypto.subtle.digest('SHA-256', textEncoder.encode(passcode)));
  const material = new Uint8Array(secretBytes.length + 1 + passcodeHash.length);
  material.set(secretBytes, 0);
  material.set(passcodeHash, secretBytes.length + 1);
  const digest = await crypto.subtle.digest('SHA-256', material);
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

/** Host dev lokal: loopback dan alamat LAN privat (untuk mencoba CMS dari HP lewat Wi-Fi yang sama). */
function isLocalDevHost(hostname: string): boolean {
  if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname === '[::1]') return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(hostname);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/** Login hanya lewat https, kecuali di host dev lokal; lewat http publik passcode terkirim tanpa enkripsi. */
export function isLoginTransportAllowed(req: Request): boolean {
  const url = new URL(req.url);
  return url.protocol === 'https:' || isLocalDevHost(url.hostname);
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

function toHex(buffer: ArrayBuffer): string {
  let hex = '';
  for (const byte of new Uint8Array(buffer)) hex += byte.toString(16).padStart(2, '0');
  return hex;
}

/**
 * Alamat yang dihitung limiter: IPv4 utuh, IPv6 dipotong ke prefiks /64. Satu pelanggan IPv6 biasanya
 * memegang satu /64 penuh, jadi menghitung per alamat bisa diakali dengan berganti alamat.
 */
export function limiterAddress(rawIp: string): string {
  const ip = rawIp.trim().toLowerCase().split('%')[0];
  if (!ip.includes(':')) return ip;
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(ip);
  if (mapped) return mapped[1];
  const halves = ip.split('::');
  if (halves.length > 2) return ip;
  const groupsOf = (s: string): string[] => (s ? s.split(':') : []);
  const head = groupsOf(halves[0]);
  const tail = halves.length === 2 ? groupsOf(halves[1]) : [];
  const zeros = halves.length === 2 ? new Array<string>(Math.max(0, 8 - head.length - tail.length)).fill('0') : [];
  const prefix = [...head, ...zeros, ...tail].slice(0, 4);
  if (prefix.length < 4 || !prefix.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return ip;
  return `${prefix.map((g) => parseInt(g, 16).toString(16)).join(':')}::/64`;
}

/**
 * Kunci klien = HMAC-SHA-256 (kunci `CMS_SESSION_SECRET`) dari `limiterAddress(CF-Connecting-IP)`; tanpa
 * header itu `'client'`. IP mentah tidak pernah disimpan, dan hash ber-kunci tidak bisa dibalik dengan
 * mencoba semua 2^32 alamat IPv4.
 */
export async function getClientKey(req: Request, env: Env): Promise<string> {
  const ip = req.headers.get('CF-Connecting-IP')?.trim();
  if (!ip) return 'client';
  const data = textEncoder.encode(`login-limit\u0000${limiterAddress(ip)}`);
  const secret = sessionSecret(env);
  // Tanpa secret yang layak, login sudah ditolak 503 sebelum limiter; cabang ini hanya untuk kelengkapan.
  if (!secret) return toHex(await crypto.subtle.digest('SHA-256', data));
  const key = await crypto.subtle.importKey('raw', textEncoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, data));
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

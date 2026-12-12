// test/worker/auth.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from 'cloudflare:workers';
import { call, login, ORIGIN, PASSCODE } from './helpers';
import type { Env } from '../../worker/env';
import { applySecurityHeaders, imageBaseFrom, readBoundedText, requireAuth } from '../../worker/lib/http';
import {
  AUTH_MAX_TRACKED_CLIENTS,
  AUTH_WINDOW_MS,
  SESSION_TTL_SECONDS,
  buildSessionCookieHeader,
  checkAuthRateLimit,
  createSignedSessionToken,
  getClientKey,
  limiterAddress,
  recordAuthFailure,
  trackedAuthClientCount,
  verifyPasscodeConstantTime,
} from '../../worker/lib/auth';
import { handleLogin } from '../../worker/routes/auth';

const post = (body: unknown, headers: Record<string, string> = {}) =>
  call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

describe('auth', () => {
  it('status reports version and writable', async () => {
    const j: any = await (await call('/api/cms/status')).json();
    expect(j).toMatchObject({ writable: true, authenticated: false, templateVersion: '0.1.0' });
  });
  it('503 when passcode secret missing', async () => {
    const r = await call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"passcode":"x"}' }, { CMS_PASSCODE: '' });
    expect(r.status).toBe(503);
  });
  it('401 on wrong passcode', async () => expect((await post({ passcode: 'salah' })).status).toBe(401));
  it('sets strict HttpOnly cookie on success', async () => {
    const r = await post({ passcode: PASSCODE });
    expect(r.status).toBe(200);
    const c = r.headers.get('Set-Cookie')!;
    for (const part of ['HttpOnly', 'SameSite=Strict', 'Path=/api/cms', 'Secure', 'Max-Age=28800']) expect(c).toContain(part);
  });
  it('403 cross-origin', async () => expect((await post({ passcode: PASSCODE }, { Origin: 'https://evil.test' })).status).toBe(403));
  it('415 without JSON content type', async () =>
    expect((await call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' })).status).toBe(415));
  it('429 after 10 failures from one IP', async () => {
    for (let i = 0; i < 10; i++) await post({ passcode: 'salah' }, { 'CF-Connecting-IP': '9.9.9.9' });
    expect((await post({ passcode: PASSCODE }, { 'CF-Connecting-IP': '9.9.9.9' })).status).toBe(429);
  });
  it('status sees the session', async () => {
    const cookie = await login();
    const j: any = await (await call('/api/cms/status', { headers: { Cookie: cookie } })).json();
    expect(j.authenticated).toBe(true);
  });
  it('error messages are Indonesian', async () => expect(((await (await post({ passcode: 'salah' })).json()) as any).error).toBe('Wrong passcode.'));
  it('CSP has no Google Fonts', async () => expect((await call('/api/cms/status')).headers.get('Content-Security-Policy')).not.toContain('googleapis'));
});

// Tes tambahan

const baseEnv = (): Env => ({ ...(env as Env) });
const SECRET = baseEnv().CMS_SESSION_SECRET;
const CSP_NO_IMAGE_HOST =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; " +
  "connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

/** Stream 1 KiB per chunk sampai `chunks` chunk, mencatat berapa kali `pull` dipanggil. */
function countingStream(chunks: number, byte = 0x78) {
  const counter = { pulled: 0 };
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (counter.pulled >= chunks) return controller.close();
      counter.pulled += 1;
      controller.enqueue(new Uint8Array(1024).fill(byte));
    },
  });
  return { stream, counter };
}

const statusJson = async (cookie: string, overrides: Partial<Env> = {}) =>
  (await (await call('/api/cms/status', { headers: { Cookie: cookie } }, overrides)).json()) as {
    authenticated: boolean;
    writable: boolean;
    missingConfig?: string[];
  };

/** Login langsung ke handler dengan URL bebas (helper `call` selalu memakai https://site.test). */
const loginAt = (url: string) =>
  handleLogin(
    new Request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: PASSCODE }) }),
    baseEnv(),
  );

describe('readBoundedText', () => {
  it('stops with 413 while streaming a body without Content-Length', async () => {
    const { stream, counter } = countingStream(1024);
    const req = new Request(ORIGIN + '/x', { method: 'POST', body: stream });
    expect(req.headers.get('Content-Length')).toBeNull();
    expect(await readBoundedText(req, 4096)).toMatchObject({ ok: false, status: 413 });
    expect(counter.pulled).toBeLessThan(16);
  });
  it('413 when Content-Length lies (small declared, big actual)', async () => {
    const req = new Request(ORIGIN + '/x', { method: 'POST', headers: { 'Content-Length': '10' }, body: 'x'.repeat(10_000) });
    expect(req.headers.get('Content-Length')).toBe('10');
    expect(await readBoundedText(req, 4096)).toMatchObject({ ok: false, status: 413 });
  });
  it('413 on a declared Content-Length over the limit, before reading', async () => {
    const { stream } = countingStream(8);
    const req = new Request(ORIGIN + '/x', { method: 'POST', headers: { 'Content-Length': '9999' }, body: stream });
    expect(await readBoundedText(req, 4096)).toMatchObject({ ok: false, status: 413 });
    expect(req.bodyUsed).toBe(false);
  });
  it('400 on invalid or truncated UTF-8', async () => {
    for (const bytes of [[0x7b, 0xff, 0xfe, 0x7d], [0x22, 0xe2, 0x82]]) {
      const req = new Request(ORIGIN + '/x', { method: 'POST', body: new Uint8Array(bytes) });
      const r = await readBoundedText(req, 4096);
      expect(r).toMatchObject({ ok: false, status: 400 });
      expect(r.ok ? '' : r.error).toBe('The request is not valid UTF-8 text.');
    }
  });
  it('decodes multi-byte UTF-8 split across chunks and allows exactly max bytes', async () => {
    const bytes = new TextEncoder().encode('{"a":"📷é"}');
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        for (const b of bytes) c.enqueue(new Uint8Array([b]));
        c.close();
      },
    });
    const req = new Request(ORIGIN + '/x', { method: 'POST', body: stream });
    expect(await readBoundedText(req, bytes.byteLength)).toEqual({ ok: true, text: '{"a":"📷é"}' });
  });
  it('login route: streamed oversize body → 413, invalid UTF-8 → 400', async () => {
    const { stream } = countingStream(64, 0x20);
    const big = await call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.1' }, body: stream });
    expect(big.status).toBe(413);
    expect(((await big.json()) as { error: string }).error).toBe('The request is too large.');
    const bad = await call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.2' }, body: new Uint8Array([0x7b, 0xff, 0x7d]) });
    expect(bad.status).toBe(400);
  });
});

describe('config, sessions, and passcode', () => {
  afterEach(() => vi.restoreAllMocks());

  it('empty, missing, short, or example session secret: login 503, status names it, no secret values leak', async () => {
    for (const CMS_SESSION_SECRET of ['', '   ', undefined, 'x'.repeat(31), 'ganti-dengan-32-karakter-acak-atau-lebih']) {
      const r = await call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: PASSCODE }) }, { CMS_SESSION_SECRET });
      expect(r.status).toBe(503);
      expect(r.headers.get('Set-Cookie')).toBeNull();
      expect(((await r.json()) as { error: string }).error).toBe('The CMS is not configured yet. Contact the person who manages this site.');
      const s = await call('/api/cms/status', {}, { CMS_SESSION_SECRET });
      const text = await s.text();
      expect(JSON.parse(text)).toMatchObject({ writable: false, authenticated: false, missingConfig: ['CMS_SESSION_SECRET'] });
      expect(text).not.toContain(PASSCODE);
      expect(text).not.toContain(SECRET);
    }
    const both: any = await (await call('/api/cms/status', {}, { CMS_PASSCODE: '', CMS_SESSION_SECRET: '' })).json();
    expect(both.missingConfig).toEqual(['CMS_PASSCODE', 'CMS_SESSION_SECRET']);
  });
  it('short or example passcode counts as missing: login 503 even with that exact passcode', async () => {
    for (const CMS_PASSCODE of ['x'.repeat(11), 'ganti-passcode-lokal']) {
      const r = await call('/api/cms/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ passcode: CMS_PASSCODE }) }, { CMS_PASSCODE });
      expect(r.status).toBe(503);
      expect((await statusJson('', { CMS_PASSCODE })).missingConfig).toEqual(['CMS_PASSCODE']);
    }
    expect((await statusJson('', { CMS_PASSCODE: 'x'.repeat(12) })).missingConfig).toBeUndefined();
  });
  it('changing the passcode signs every session out', async () => {
    const cookie = await login();
    expect((await statusJson(cookie)).authenticated).toBe(true);
    expect((await statusJson(cookie, { CMS_PASSCODE: 'passcode-baru-yang-panjang' })).authenticated).toBe(false);
  });
  it('session cookie is found when it is not the first cookie', async () => {
    const cookie = await login();
    expect((await statusJson(`a=1; theme=dark; ${cookie}`)).authenticated).toBe(true);
  });
  it('session expiry is in the future and at most 8 hours ahead', async () => {
    const before = Date.now();
    const token = (await login()).split('=')[1];
    const payload = JSON.parse(atob(token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))) as { exp: number };
    expect(payload.exp).toBeGreaterThan(before);
    expect(payload.exp).toBeLessThanOrEqual(Date.now() + SESSION_TTL_SECONDS * 1000);
    expect(payload.exp).toBeGreaterThanOrEqual(before + SESSION_TTL_SECONDS * 1000);
  });
  it('login over plain http is refused on public hosts, allowed on local dev hosts', async () => {
    const refused = await loginAt('http://site.test/api/cms/auth');
    expect(refused.status).toBe(403);
    expect(((await refused.json()) as { error: string }).error).toBe('CMS sign-in only works over https. Open the site with an https:// address.');
    expect(refused.headers.get('Set-Cookie')).toBeNull();
    for (const url of ['http://localhost:5173', 'http://127.0.0.1:8787', 'http://[::1]:5173', 'http://192.168.1.20:5173', 'http://10.0.0.5:5173', 'http://172.20.1.1:5173']) {
      expect((await loginAt(`${url}/api/cms/auth`)).status).toBe(200);
    }
    for (const url of ['http://172.32.0.1', 'http://11.0.0.1', 'http://192.169.0.1']) {
      expect((await loginAt(`${url}/api/cms/auth`)).status).toBe(403);
    }
  });
  it('403 when Sec-Fetch-Site is cross-site even without Origin', async () => {
    const r = await handleLogin(
      new Request(ORIGIN + '/api/cms/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'cross-site' },
        body: JSON.stringify({ passcode: PASSCODE }),
      }),
      baseEnv(),
    );
    expect(r.status).toBe(403);
  });
  it('status omits missingConfig when configured and reports supportContact', async () => {
    const j: any = await (await call('/api/cms/status', {}, { SUPPORT_CONTACT: ' wa.me/628123 ' })).json();
    expect(j).toEqual({ writable: true, authenticated: false, templateVersion: '0.1.0', supportContact: 'wa.me/628123' });
  });
  it('an empty secret never authenticates and never signs', async () => {
    const cookie = await login();
    expect((await statusJson(cookie)).authenticated).toBe(true);
    expect((await statusJson(cookie, { CMS_SESSION_SECRET: '' })).authenticated).toBe(false);
    expect(await requireAuth(new Request(ORIGIN + '/api/cms/x', { headers: { Cookie: cookie } }), { ...baseEnv(), CMS_SESSION_SECRET: '' })).not.toBeNull();
    expect(await requireAuth(new Request(ORIGIN + '/api/cms/x', { headers: { Cookie: cookie } }), { ...baseEnv(), CMS_PASSCODE: ' ' })).not.toBeNull();
    for (const CMS_SESSION_SECRET of ['', '  ']) expect(await createSignedSessionToken({ ...baseEnv(), CMS_SESSION_SECRET })).toBeNull();
    expect(await verifyPasscodeConstantTime('', '')).toBe(false);
  });
  it('a session from another secret is rejected', async () => {
    const cookie = await login();
    expect((await statusJson(cookie, { CMS_SESSION_SECRET: 'another-secret-another-secret-0000' })).authenticated).toBe(false);
  });
  it('tampered session cookies are not authenticated', async () => {
    const cookie = await login();
    const [name, token] = cookie.split('=');
    const [payload, sig] = token.split('.');
    const flip = (s: string) => (s[0] === 'A' ? 'B' : 'A') + s.slice(1);
    const forgedPayload = btoa(JSON.stringify({ v: 1, exp: Date.now() + 10 * 365 * 86_400_000 })).replace(/=+$/, '');
    for (const bad of [`${payload}.${flip(sig)}`, `${flip(payload)}.${sig}`, `${forgedPayload}.${sig}`, `${payload}.${sig}A`, payload, `.${sig}`, '']) {
      expect((await statusJson(`${name}=${bad}`)).authenticated).toBe(false);
    }
    expect((await statusJson(cookie)).authenticated).toBe(true);
  });
  it('an expired session cookie is not authenticated', async () => {
    const realNow = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(realNow - (SESSION_TTL_SECONDS * 1000 + 60_000));
    const cookie = await login();
    vi.restoreAllMocks();
    expect((await statusJson(cookie)).authenticated).toBe(false);
  });
  it('passcode compare: SHA-256 both sides, any lengths, exact match only', async () => {
    expect(await verifyPasscodeConstantTime(PASSCODE, PASSCODE)).toBe(true);
    expect(await verifyPasscodeConstantTime('x', PASSCODE)).toBe(false);
    expect(await verifyPasscodeConstantTime(PASSCODE + 'x'.repeat(500), PASSCODE)).toBe(false);
  });
  it('requireAuth: 403 cross-origin POST, 401 without session, null with session', async () => {
    const cookie = await login();
    const cross = await requireAuth(new Request(ORIGIN + '/api/cms/x', { method: 'POST', headers: { Cookie: cookie, Origin: 'https://evil.test' } }), baseEnv());
    expect(cross?.status).toBe(403);
    const none = await requireAuth(new Request(ORIGIN + '/api/cms/x'), baseEnv());
    expect(none?.status).toBe(401);
    expect(await requireAuth(new Request(ORIGIN + '/api/cms/x', { method: 'POST', headers: { Cookie: cookie, Origin: ORIGIN } }), baseEnv())).toBeNull();
  });
  it('cookie has no Secure flag on plain http (local dev)', () => {
    expect(buildSessionCookieHeader(new Request('http://127.0.0.1:5173/api/cms/auth'), 't', 5)).toBe('wp02_cms_session=t; HttpOnly; Path=/api/cms; SameSite=Strict; Max-Age=5');
  });
  it('logout clears the cookie and rejects cross-origin', async () => {
    const r = await call('/api/cms/logout', { method: 'POST' });
    expect(r.status).toBe(200);
    expect(r.headers.get('Set-Cookie')).toBe('wp02_cms_session=; HttpOnly; Path=/api/cms; SameSite=Strict; Max-Age=0; Secure');
    expect((await call('/api/cms/logout', { method: 'POST', headers: { Origin: 'https://evil.test' } })).status).toBe(403);
  });
});

describe('image origin and security headers', () => {
  it('imageBaseFrom accepts only https origins (http only for localhost)', () => {
    const cases: Array<[string, string]> = [
      [' https://img.x.test/ ', 'https://img.x.test'],
      ['http://evil.test', ''],
      ['javascript:alert(1)', ''],
      ['', ''],
      ['img.x.test', ''],
      ['https://img.test;connect-src', ''],
      ['http://localhost:8787/x', 'http://localhost:8787'],
      ['http://127.0.0.1:9000', 'http://127.0.0.1:9000'],
      ['https://user:pw@IMG.Test:8443/p?q#h', 'https://img.test:8443'],
    ];
    for (const [input, expected] of cases) expect(imageBaseFrom({ ...baseEnv(), IMAGE_BASE_URL: input })).toBe(expected);
  });
  it('CSP contains the image origin only when it is set', async () => {
    const plain = await call('/api/cms/status');
    expect(plain.headers.get('Content-Security-Policy')).toBe(CSP_NO_IMAGE_HOST);
    const withHost = await call('/api/cms/status', {}, { IMAGE_BASE_URL: ' https://img.x.test/ ' });
    expect(withHost.headers.get('Content-Security-Policy')).toBe(CSP_NO_IMAGE_HOST.replace('blob:;', 'blob: https://img.x.test;'));
    const rejected = await call('/api/cms/status', {}, { IMAGE_BASE_URL: 'http://evil.test' });
    expect(rejected.headers.get('Content-Security-Policy')).toBe(CSP_NO_IMAGE_HOST);
    const h = new Headers();
    applySecurityHeaders(h, "https://x.test; script-src 'unsafe-inline'");
    expect(h.get('Content-Security-Policy')).toBe(CSP_NO_IMAGE_HOST);
  });
  it('API responses carry the WP01 security headers', async () => {
    const r = await call('/api/cms/status');
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(r.headers.get('X-Frame-Options')).toBe('DENY');
    expect(r.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(r.headers.get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=()');
    expect(r.headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(r.headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('router', () => {
  afterEach(() => vi.restoreAllMocks());

  it('405 with Allow on a wrong method; HEAD works where GET does', async () => {
    const get = await call('/api/cms/auth');
    expect(get.status).toBe(405);
    expect(get.headers.get('Allow')).toBe('POST');
    expect(get.headers.get('Content-Security-Policy')).toBe(CSP_NO_IMAGE_HOST);
    const post = await call('/api/cms/status', { method: 'POST' });
    expect(post.status).toBe(405);
    expect(post.headers.get('Allow')).toBe('GET, HEAD');
    const head = await call('/api/cms/status', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  });
  it('404 JSON on an unknown CMS path', async () => {
    for (const path of ['/api/cms/nope', '/api/cms', '/api/cms/status/']) {
      const r = await call(path);
      expect(r.status).toBe(404);
      expect(await r.json()).toEqual({ error: 'Unknown CMS endpoint.' });
      expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    }
  });
  it('404 JSON on an unknown API path outside /api/cms (not the SPA fallback)', async () => {
    for (const path of ['/api', '/api/', '/api/foo', '/api/cmsx']) {
      const r = await call(path);
      expect(r.status).toBe(404);
      expect(r.headers.get('Content-Type')).toContain('application/json');
      expect(await r.json()).toEqual({ error: 'Unknown API endpoint.' });
      expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    }
  });
  it('other paths still go to static assets', async () => {
    const r = await call('/');
    expect(r.status).toBe(200);
    expect(r.headers.get('Content-Type')).toContain('text/html');
  });
  it('top-level catch returns JSON 500 and logs structured JSON without secrets', async () => {
    const logged: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((line: string) => void logged.push(line));
    const throwing: Fetcher = {
      fetch: async () => {
        throw new Error('assets down');
      },
      connect: () => {
        throw new Error('not used');
      },
    };
    const r = await call('/', { headers: { Cookie: 'wp02_cms_session=abc.def' } }, { ASSETS: throwing });
    expect(r.status).toBe(500);
    expect(r.headers.get('Content-Type')).toContain('application/json');
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await r.json()).toEqual({ error: 'Something went wrong on the server.' });
    expect(logged).toHaveLength(1);
    expect(JSON.parse(logged[0])).toEqual({ message: 'Unhandled error in fetch', path: '/', error: 'Error: assets down' });
    expect(logged[0]).not.toContain('abc.def');
  });
});

describe('login rate limit', () => {
  const keyFor = (ip: string, e: Env = baseEnv()) => getClientKey(new Request(ORIGIN, { headers: { 'CF-Connecting-IP': ip } }), e);

  it('stores a keyed hash of the IP, never the raw IP', async () => {
    const ip = '203.0.113.7';
    const key = await keyFor(ip);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain(ip);
    expect(await keyFor(ip)).toBe(key);
    expect(await keyFor(ip, { ...baseEnv(), CMS_SESSION_SECRET: 'another-secret-another-secret-0000' })).not.toBe(key);
    expect(await getClientKey(new Request(ORIGIN), baseEnv())).toBe('client');
    for (let i = 0; i < 10; i++) await post({ passcode: 'salah' }, { 'CF-Connecting-IP': ip });
    expect(checkAuthRateLimit(key).allowed).toBe(false);
    expect(checkAuthRateLimit(ip).allowed).toBe(true);
  });
  it('limiterAddress: full IPv4, /64 prefix for IPv6', () => {
    const cases: Array<[string, string]> = [
      ['203.0.113.7', '203.0.113.7'],
      [' 203.0.113.7 ', '203.0.113.7'],
      ['::ffff:203.0.113.7', '203.0.113.7'],
      ['2001:db8:1:2:aaaa:bbbb:cccc:1', '2001:db8:1:2::/64'],
      ['2001:0DB8:0001:0002:0:0:0:5', '2001:db8:1:2::/64'],
      ['2001:db8:1:2::9', '2001:db8:1:2::/64'],
      ['2001:db8::1', '2001:db8:0:0::/64'],
      ['fe80::1%eth0', 'fe80:0:0:0::/64'],
    ];
    for (const [input, expected] of cases) expect(limiterAddress(input)).toBe(expected);
  });
  it('rotating IPv6 addresses inside one /64 still hits 429', async () => {
    for (let i = 1; i <= 10; i++) await post({ passcode: 'salah' }, { 'CF-Connecting-IP': `2001:db8:77:1::${i.toString(16)}` });
    expect((await post({ passcode: PASSCODE }, { 'CF-Connecting-IP': '2001:db8:77:1:ffff::1' })).status).toBe(429);
    expect((await post({ passcode: PASSCODE }, { 'CF-Connecting-IP': '2001:db8:77:2::1' })).status).toBe(200);
  });
  it('the 429 log line holds no IP and no client key', async () => {
    const ip = '203.0.113.44';
    for (let i = 0; i < 10; i++) await post({ passcode: 'salah' }, { 'CF-Connecting-IP': ip });
    const logged: string[] = [];
    const spy = vi.spyOn(console, 'warn').mockImplementation((line: string) => void logged.push(line));
    expect((await post({ passcode: 'salah' }, { 'CF-Connecting-IP': ip })).status).toBe(429);
    spy.mockRestore();
    expect(logged).toHaveLength(1);
    expect(Object.keys(JSON.parse(logged[0])).sort()).toEqual(['message', 'retryAfterSec']);
    expect(logged[0]).not.toContain(ip);
    expect(logged[0]).not.toContain(await keyFor(ip));
  });
  it('429 carries Retry-After and an Indonesian message; success clears the counter', async () => {
    const ip = { 'CF-Connecting-IP': '203.0.113.8' };
    for (let i = 0; i < 10; i++) await post({ passcode: 'salah' }, ip);
    const blocked = await post({ passcode: PASSCODE }, ip);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThan(800);
    expect(((await blocked.json()) as { error: string }).error).toBe('Too many failed attempts. Try again in 15 minute(s).');

    const other = { 'CF-Connecting-IP': '203.0.113.9' };
    for (let i = 0; i < 9; i++) await post({ passcode: 'salah' }, other);
    expect((await post({ passcode: PASSCODE }, other)).status).toBe(200);
    for (let i = 0; i < 9; i++) await post({ passcode: 'salah' }, other);
    expect((await post({ passcode: 'salah' }, other)).status).toBe(401);
  });
  it('the limiter map never exceeds 1000 entries', () => {
    expect(AUTH_MAX_TRACKED_CLIENTS).toBe(1000);
    for (let i = 0; i < 1500; i++) recordAuthFailure(`cap-${i}`);
    expect(trackedAuthClientCount()).toBe(1000);
    for (let i = 0; i < 9; i++) recordAuthFailure('cap-1499');
    expect(checkAuthRateLimit('cap-1499').allowed).toBe(false);
    expect(checkAuthRateLimit('cap-0').allowed).toBe(true);
  });
  it('a full map drops expired entries before live ones', () => {
    const realNow = Date.now();
    const spy = vi.spyOn(Date, 'now').mockReturnValue(realNow - 2 * AUTH_WINDOW_MS);
    for (let i = 0; i < 1000; i++) recordAuthFailure(`stale-${i}`);
    expect(trackedAuthClientCount()).toBe(1000);
    spy.mockRestore();
    recordAuthFailure('fresh');
    expect(trackedAuthClientCount()).toBe(1);
  });
});

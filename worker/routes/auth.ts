import type { Env } from '../env';
import {
  CROSS_ORIGIN_ERROR,
  isRecord,
  isSameOriginRequest,
  jsonResponse,
  readBoundedText,
  requireJsonContentType,
} from '../lib/http';
import {
  buildSessionCookieHeader,
  checkAuthRateLimit,
  clearAuthFailures,
  configuredPasscode,
  createSignedSessionToken,
  getClientKey,
  isLoginTransportAllowed,
  missingCmsConfig,
  recordAuthFailure,
  SESSION_TTL_SECONDS,
  verifyPasscodeConstantTime,
} from '../lib/auth';

const LOGIN_BODY_MAX_BYTES = 4 * 1024;

/** POST /api/cms/auth: tukar passcode dengan cookie sesi. */
export async function handleLogin(request: Request, env: Env): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonResponse({ error: CROSS_ORIGIN_ERROR }, 403);
  if (!isLoginTransportAllowed(request)) {
    return jsonResponse({ error: 'CMS sign-in only works over https. Open the site with an https:// address.' }, 403);
  }
  if (!requireJsonContentType(request)) {
    return jsonResponse({ error: 'Content-Type must be application/json.' }, 415);
  }
  // Gagal dalam keadaan tertutup: tanpa passcode atau secret sesi yang layak, tidak ada yang bisa masuk.
  if (missingCmsConfig(env).length > 0) {
    return jsonResponse({ error: 'The CMS is not configured yet. Contact the person who manages this site.' }, 503);
  }

  const clientKey = await getClientKey(request, env);
  const limit = checkAuthRateLimit(clientKey);
  if (!limit.allowed) {
    console.warn(JSON.stringify({ message: 'cms login rate limited', retryAfterSec: limit.retryAfterSec }));
    const minutes = Math.ceil(limit.retryAfterSec / 60);
    return jsonResponse(
      { error: `Too many failed attempts. Try again in ${minutes} minute(s).` },
      429,
      { 'Retry-After': String(limit.retryAfterSec) },
    );
  }
  // Percobaan dihitung sebelum await berikutnya (cek dan catat sinkron, tanpa jeda), supaya permintaan
  // paralel tidak lolos semua dari cek yang sama. Login yang berhasil menghapus hitungannya.
  recordAuthFailure(clientKey);

  const body = await readBoundedText(request, LOGIN_BODY_MAX_BYTES);
  if (!body.ok) return jsonResponse({ error: body.error }, body.status);

  let parsed: unknown;
  try {
    parsed = JSON.parse(body.text);
  } catch {
    return jsonResponse({ error: 'Invalid JSON format.' }, 400);
  }
  const candidate = isRecord(parsed) && typeof parsed.passcode === 'string' ? parsed.passcode.trim() : '';
  if (!candidate) return jsonResponse({ error: 'Passcode is required.' }, 400);

  if (!(await verifyPasscodeConstantTime(candidate, configuredPasscode(env)))) {
    return jsonResponse({ error: 'Wrong passcode.' }, 401);
  }

  clearAuthFailures(clientKey);
  const token = await createSignedSessionToken(env);
  if (!token) return jsonResponse({ error: 'The CMS is not configured yet. Contact the person who manages this site.' }, 503);
  return jsonResponse({ ok: true }, 200, {
    'Set-Cookie': buildSessionCookieHeader(request, token, SESSION_TTL_SECONDS),
  });
}

/** POST /api/cms/logout: hapus cookie sesi di browser. */
export async function handleLogout(request: Request): Promise<Response> {
  if (!isSameOriginRequest(request)) return jsonResponse({ error: CROSS_ORIGIN_ERROR }, 403);
  return jsonResponse({ ok: true }, 200, { 'Set-Cookie': buildSessionCookieHeader(request, '', 0) });
}

// POST /api/cms/reset: kembalikan situs ke konten awal klien (atau seed bawaan bila tidak ada), PRD §10.7.
import type { Env } from '../env';
import { isRecord, jsonResponse, readBoundedText, requireAuth, requireJsonContentType } from '../lib/http';
import { resetContent } from '../lib/store';

/** Body yang sah hanya `{ "confirm": "RESET" }`; 1 KB cukup longgar untuk spasi. */
const RESET_BODY_MAX_BYTES = 1024;

function isConfirmed(text: string): boolean {
  try {
    const raw: unknown = JSON.parse(text);
    return isRecord(raw) && raw.confirm === 'RESET';
  } catch {
    return false;
  }
}

/**
 * Auth → JSON → body terbatas → `{ confirm: 'RESET' }` (selain itu 400). Versi aktif masuk riwayat, jadi reset
 * bisa dibatalkan dengan memuat versi itu. Foto unggahan tidak disentuh. Starter yang rusak → 409 tanpa perubahan.
 */
export async function handleReset(request: Request, env: Env): Promise<Response> {
  const denied = await requireAuth(request, env);
  if (denied) return denied;
  if (!requireJsonContentType(request)) return jsonResponse({ error: 'Content-Type harus application/json.' }, 415);
  const body = await readBoundedText(request, RESET_BODY_MAX_BYTES);
  if (!body.ok) return jsonResponse({ error: body.error }, body.status);
  if (!isConfirmed(body.text)) return jsonResponse({ error: 'Ketik RESET untuk konfirmasi.' }, 400);

  const result = await resetContent(env);
  if (!result.ok) {
    console.warn(JSON.stringify({ message: 'cms reset refused, starter unreadable', reason: result.reason }));
    return jsonResponse({ error: 'Konten awal situs tidak terbaca. Hubungi pengelola situs.' }, 409);
  }
  console.log(JSON.stringify({ message: 'cms content reset', source: result.source, etag: result.etag }));
  return jsonResponse({ ok: true, etag: result.etag });
}

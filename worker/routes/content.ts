import type { Env } from '../env';
import { LIMITS, migrateContent, validateContent } from '../../shared';
import { jsonResponse, readBoundedText, requireAuth, requireJsonContentType } from '../lib/http';
import { maxPhotosFrom, readContent, writeContent } from '../lib/store';

/**
 * GET /api/cms/content dan GET /content.json. Publik (konten memang publik), dan dipanggil pada setiap
 * kunjungan: hanya baca R2, parse, migrasi, dan validasi.
 */
export async function handleGetContent(request: Request, env: Env): Promise<Response> {
  const { content, etag, source } = await readContent(env, new URL(request.url).origin);
  return jsonResponse(content, 200, { ETag: etag, 'X-Content-Source': source });
}

/** POST /api/cms/content: simpan konten dengan `If-Match` (etag dari GET), versi lama masuk riwayat. */
export async function handleSaveContent(request: Request, env: Env): Promise<Response> {
  const denied = await requireAuth(request, env);
  if (denied) return denied;
  if (!requireJsonContentType(request)) {
    return jsonResponse({ error: 'Content-Type harus application/json.' }, 415);
  }
  const ifMatch = request.headers.get('If-Match')?.trim() ?? '';
  if (!ifMatch) return jsonResponse({ error: 'Muat ulang editor sebelum menyimpan.' }, 428);

  const body = await readBoundedText(request, LIMITS.contentBytes);
  if (!body.ok) return jsonResponse({ error: body.error }, body.status);

  let raw: unknown;
  try {
    raw = JSON.parse(body.text);
  } catch {
    return jsonResponse({ error: 'Format JSON tidak valid.' }, 400);
  }
  const migrated = migrateContent(raw);
  if (!migrated.ok) return jsonResponse({ error: migrated.error }, 422);
  const validated = validateContent(migrated.content, { maxPhotos: maxPhotosFrom(env) });
  if (!validated.ok) return jsonResponse({ error: validated.error }, 422);

  const result = await writeContent(env, validated.content, ifMatch);
  if (!result.ok) {
    console.log(JSON.stringify({ message: 'cms content save conflict' }));
    return jsonResponse({ error: 'Konten diubah di tempat lain. Muat ulang?' }, 409);
  }
  console.log(JSON.stringify({ message: 'cms content saved', etag: result.etag }));
  return jsonResponse({ ok: true, etag: result.etag });
}

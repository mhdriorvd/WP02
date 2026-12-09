// GET /api/cms/history dan GET /api/cms/history/<id>: daftar versi riwayat dan isi satu versi (PRD §10.8).
import type { Env } from '../env';
import { jsonResponse, requireAuth } from '../lib/http';
import { isHistoryId, readHistoryIndex, readHistoryVersion } from '../lib/store';

/** Daftar versi, terbaru di depan: `{ versions: [{ id, savedAt }] }`. Indeks yang hilang atau rusak dibangun ulang. */
export async function handleHistoryList(request: Request, env: Env): Promise<Response> {
  const denied = await requireAuth(request, env);
  if (denied) return denied;
  const versions = (await readHistoryIndex(env)).map(({ id, savedAt }) => ({ id, savedAt }));
  return jsonResponse({ versions });
}

/**
 * Isi satu versi apa adanya (stream dari R2), juga bila teksnya bukan konten yang valid: CMS memvalidasi sebelum
 * memuatnya ke editor. Id harus berformat id riwayat store (`isHistoryId`) sebelum R2 disentuh; `id` adalah
 * segmen path mentah, jadi bentuk ter-encode apa pun ditolak.
 */
export async function handleHistoryVersion(request: Request, env: Env, id: string): Promise<Response> {
  const denied = await requireAuth(request, env);
  if (denied) return denied;
  const object = isHistoryId(id) ? await readHistoryVersion(env, id) : null;
  if (!object) return jsonResponse({ error: 'Versi riwayat tidak ditemukan.' }, 404);
  return new Response(object.body, {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

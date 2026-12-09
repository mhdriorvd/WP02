import type { Env } from './env';

// Router sementara (Task 1). Lapisan HTTP, auth, dan rute lengkap menyusul di Task 5–9.
function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/cms/status') {
      return jsonResponse({ ok: true });
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

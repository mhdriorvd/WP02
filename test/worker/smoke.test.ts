import { describe, it, expect } from 'vitest';
import { call } from './helpers';

describe('smoke', () => {
  it('status endpoint answers JSON', async () => {
    const res = await call('/api/cms/status');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('application/json');
  });
  it('R2 binding exists', async () => {
    const { env } = await import('cloudflare:workers');
    expect(env.CMS_BUCKET).toBeDefined();
  });
});

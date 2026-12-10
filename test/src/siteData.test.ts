// test/src/siteData.test.ts
import { it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseInlineJson, loadContent, getSiteConfig, readInlineContent } from '../../src/lib/siteData';
const seed = readFileSync('public/content.json', 'utf8');
const doc = (inner: string | null) => ({ getElementById: (id: string) => id === 'cms-content' && inner !== null ? { textContent: inner } : null }) as unknown as Document;

it('parseInlineJson tolerates garbage', () => {
  expect(parseInlineJson('{bad')).toBeNull();
  expect(parseInlineJson('')).toBeNull();
  expect(parseInlineJson<{ a: number }>('{"a":1}')).toEqual({ a: 1 });
});
it('prefers inline content without fetching', async () => {
  const f = vi.fn();
  const c = await loadContent(doc(seed), f as any);
  expect(c.meta.fullName).toBe('M. Rio Rivalda');
  expect(f).not.toHaveBeenCalled();
});
it('falls back to API then /content.json', async () => {
  const f = vi.fn()
    .mockResolvedValueOnce(new Response('x', { status: 500 }))
    .mockResolvedValueOnce(new Response(seed, { status: 200 }));
  const c = await loadContent(doc(null), f as any);
  expect(c.hero.photoId).toBe('ph-demo-hero01');
  expect(f.mock.calls.map((a) => String(a[0]))).toEqual(['/api/cms/content', '/content.json']);
});
it('throws Indonesian error when everything fails', async () => {
  const f = vi.fn().mockResolvedValue(new Response('x', { status: 500 }));
  await expect(loadContent(doc(null), f as any)).rejects.toThrow('Konten tidak bisa dimuat.');
});

// Tes tambahan (tidak ditetapkan plan): cadangan untuk JSON yang rusak atau ditolak `migrateContent`, opsi fetch,
// fetch yang melempar error, dan `getSiteConfig`.
const configDoc = (inner: string | null) =>
  ({ getElementById: (id: string) => (id === 'site-config' && inner !== null ? { textContent: inner } : null) }) as unknown as Document;
const DEFAULT_CONFIG = { imageBaseUrl: '', templateVersion: 'dev', supportContact: '' };

it('parseInlineJson returns null for null and undefined', () => {
  expect(parseInlineJson(null)).toBeNull();
  expect(parseInlineJson(undefined)).toBeNull();
});
it('skips broken inline content and uses the API with no-store', async () => {
  const f = vi.fn().mockResolvedValueOnce(new Response(seed, { status: 200 }));
  const c = await loadContent(doc('{"schemaVersion":1,'), f as any);
  expect(c.meta.fullName).toBe('M. Rio Rivalda');
  expect(f).toHaveBeenCalledTimes(1);
  expect(f.mock.calls[0]).toEqual(['/api/cms/content', expect.objectContaining({ cache: 'no-store' })]);
});
it('treats inline content rejected by migrateContent as missing', async () => {
  const f = vi.fn().mockResolvedValueOnce(new Response(seed, { status: 200 }));
  const newer = JSON.stringify({ ...JSON.parse(seed), schemaVersion: 999 });
  const c = await loadContent(doc(newer), f as any);
  expect(c.hero.photoId).toBe('ph-demo-hero01');
  expect(f).toHaveBeenCalledTimes(1);
});
it('treats a 200 response that fails migrateContent as a failure', async () => {
  const f = vi.fn()
    .mockResolvedValueOnce(new Response('[1,2,3]', { status: 200 }))
    .mockResolvedValueOnce(new Response(seed, { status: 200 }));
  const c = await loadContent(doc(null), f as any);
  expect(c.meta.fullName).toBe('M. Rio Rivalda');
  expect(f.mock.calls.map((a) => String(a[0]))).toEqual(['/api/cms/content', '/content.json']);
});
it('treats a 200 response with broken JSON as a failure', async () => {
  const f = vi.fn()
    .mockResolvedValueOnce(new Response('<!doctype html>', { status: 200 }))
    .mockResolvedValueOnce(new Response(seed, { status: 200 }));
  const c = await loadContent(doc(null), f as any);
  expect(c.hero.photoId).toBe('ph-demo-hero01');
});
it('falls through when fetch rejects (network error)', async () => {
  const f = vi.fn()
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce(new Response(seed, { status: 200 }));
  const c = await loadContent(doc(null), f as any);
  expect(c.meta.fullName).toBe('M. Rio Rivalda');
});
it('throws the Indonesian error when every source is unusable', async () => {
  const f = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce(new Response('{"schemaVersion":"x"}', { status: 200 }));
  await expect(loadContent(doc('{bad'), f as any)).rejects.toThrow('Konten tidak bisa dimuat.');
});

it('getSiteConfig returns defaults when #site-config is missing or broken', () => {
  expect(getSiteConfig(configDoc(null))).toEqual(DEFAULT_CONFIG);
  expect(getSiteConfig(configDoc(''))).toEqual(DEFAULT_CONFIG);
  expect(getSiteConfig(configDoc('{bad'))).toEqual(DEFAULT_CONFIG);
  expect(getSiteConfig(configDoc('null'))).toEqual(DEFAULT_CONFIG);
  expect(getSiteConfig(configDoc('["https://img.example.com"]'))).toEqual(DEFAULT_CONFIG);
});
it('getSiteConfig returns the parsed values', () => {
  const inline = { imageBaseUrl: 'https://img.example.com', templateVersion: '0.1.0', supportContact: 'wa.me/62800' };
  expect(getSiteConfig(configDoc(JSON.stringify(inline)))).toEqual(inline);
});
it('getSiteConfig keeps defaults for fields that are absent or not strings', () => {
  const inline = JSON.stringify({ imageBaseUrl: 42, templateVersion: '0.1.0' });
  expect(getSiteConfig(configDoc(inline))).toEqual({ ...DEFAULT_CONFIG, templateVersion: '0.1.0' });
});

// Plan 2 Task 4: render pertama sinkron dan batas waktu fetch cadangan (Review Focus 5).
it('readInlineContent returns content synchronously, or null when missing or corrupt', () => {
  expect(readInlineContent(doc(seed))?.meta.fullName).toBe('M. Rio Rivalda');
  expect(readInlineContent(doc(null))).toBeNull();
  expect(readInlineContent(doc('{bad'))).toBeNull();
});
it('gives up on a hanging network after the timeout', async () => {
  const hanging = vi.fn(
    (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      }),
  );
  await expect(loadContent(doc(null), hanging as unknown as typeof fetch, 20)).rejects.toThrow('Konten tidak bisa dimuat.');
});

// test/shared/photos.test.ts
import { it, expect } from 'vitest';
import { photoVariantUrl, photoSrcSet, parseUploadFileName, collectPhotoIds, UPLOAD_KEY_PREFIX, UPLOAD_ID_RE } from '../../shared';
import { validContent } from './fixtures';
const up = { src: '/images/uploads/ph-0123456789ab', ext: 'webp' as const };
const demo = { src: '/images/demo/ph-demo-w01', ext: 'webp' as const };
it('prefixes uploads with base', () => expect(photoVariantUrl(up, 'md', 'https://img.raka.my.id/')).toBe('https://img.raka.my.id/images/uploads/ph-0123456789ab-md.webp'));
it('never prefixes demo', () => expect(photoVariantUrl(demo, 'lg', 'https://img.raka.my.id')).toBe('/images/demo/ph-demo-w01-lg.webp'));
it('empty base keeps path', () => expect(photoVariantUrl(up, 'sm', '')).toBe('/images/uploads/ph-0123456789ab-sm.webp'));
it('srcset uses actual widths', () => expect(photoSrcSet({ ...up, variants: { sm: 480, md: 1200, lg: 2400 } } as any, '', ['md', 'lg']))
  .toBe('/images/uploads/ph-0123456789ab-md.webp 1200w, /images/uploads/ph-0123456789ab-lg.webp 2400w'));
it('parses upload names', () => expect(parseUploadFileName('ph-0123456789ab-lg.jpg')).toEqual({ id: 'ph-0123456789ab', variant: 'lg', ext: 'jpg' }));
it('rejects traversal', () => expect(parseUploadFileName('../ph-0123456789ab-lg.jpg')).toBeNull());

// Tes tambahan: perilaku yang tidak ditetapkan plan.
it('strips every trailing slash from the base', () => expect(photoVariantUrl(up, 'lg', 'https://img.raka.my.id///')).toBe('https://img.raka.my.id/images/uploads/ph-0123456789ab-lg.webp'));
it('keeps the photo extension', () => expect(photoVariantUrl({ ...up, ext: 'jpg' }, 'sm', '')).toBe('/images/uploads/ph-0123456789ab-sm.jpg'));
it('srcset defaults to sm, md, lg and prefixes uploads', () => expect(photoSrcSet({ ...up, variants: { sm: 480, md: 1200, lg: 2400 } }, 'https://img.raka.my.id'))
  .toBe('https://img.raka.my.id/images/uploads/ph-0123456789ab-sm.webp 480w, https://img.raka.my.id/images/uploads/ph-0123456789ab-md.webp 1200w, https://img.raka.my.id/images/uploads/ph-0123456789ab-lg.webp 2400w'));
it('srcset keeps one candidate per width (duplicate descriptors are invalid)', () => expect(photoSrcSet({ ...demo, variants: { sm: 400, md: 400, lg: 400 } }, ''))
  .toBe('/images/demo/ph-demo-w01-sm.webp 400w'));
it('upload URL path is "/" + R2 key, and its file name parses back', () => {
  const key = photoVariantUrl(up, 'md', '').slice(1);
  expect(key.startsWith(UPLOAD_KEY_PREFIX)).toBe(true);
  expect(parseUploadFileName(key.slice(UPLOAD_KEY_PREFIX.length))).toEqual({ id: 'ph-0123456789ab', variant: 'md', ext: 'webp' });
});
it('rejects names outside the upload pattern', () => {
  for (const name of [
    'ph-0123456789AB-lg.jpg', // hex huruf besar
    'ph-0123456789ab-lg.png', // ekstensi lain
    'ph-0123456789ab-lg.jpeg',
    'ph-0123456789ab-lg.jpg.webp', // sufiks tambahan
    'ph-0123456789ab-lg.jpg\n',
    'ph-0123456789ab-xl.webp', // varian tidak dikenal
    'ph-0123456789a-lg.webp', // 11 hex
    'ph-0123456789abc-lg.webp', // 13 hex
    'ph-demo-w01-lg.webp', // foto demo, bukan unggahan
    'images/uploads/ph-0123456789ab-lg.webp',
    '',
  ]) expect(parseUploadFileName(name), JSON.stringify(name)).toBeNull();
});
it('collects photo ids', () => expect(collectPhotoIds(validContent())).toEqual(new Set(['ph-a', 'ph-b'])));
it('collectPhotoIds tolerates unvalidated data (history index rebuild)', () => {
  expect(collectPhotoIds({} as any)).toEqual(new Set());
  expect(collectPhotoIds(null as any)).toEqual(new Set());
  expect(collectPhotoIds({ photos: [null, { id: 7 }, { id: 'ph-x' }] } as any)).toEqual(new Set(['ph-x']));
});
it('trims whitespace around imageBaseUrl', () => expect(photoVariantUrl({ src: '/images/uploads/ph-0123456789ab', ext: 'webp' }, 'md', ' https://img.x/\n')).toBe('https://img.x/images/uploads/ph-0123456789ab-md.webp'));
it('exports the upload id pattern', () => {
  expect(UPLOAD_ID_RE.test('ph-0123456789ab')).toBe(true);
  expect(UPLOAD_ID_RE.test('ph-demo-w01')).toBe(false);
  expect(UPLOAD_ID_RE.test('ph-0123456789ab\n')).toBe(false);
});

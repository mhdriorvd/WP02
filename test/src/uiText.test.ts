import { it, expect } from 'vitest';
import { UI_TEXT, uiText } from '../../src/lib/uiText';

/** Semua nilai teks, dengan fungsi dipanggil memakai argumen contoh. */
function strings(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') return [[path, String((value as (...a: unknown[]) => unknown)('Wedding', 'Paket A'))]];
  if (value && typeof value === 'object')
    return Object.entries(value).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
  return [];
}

it('id and en have exactly the same keys', () => {
  const keys = (lang: 'id' | 'en') => strings(UI_TEXT[lang]).map(([k]) => k).sort();
  expect(keys('en')).toEqual(keys('id'));
});

it('every UI string is non-empty and has no em dash', () => {
  for (const lang of ['id', 'en'] as const)
    for (const [key, text] of strings(UI_TEXT[lang])) {
      expect(text.trim(), `${lang}.${key}`).not.toBe('');
      expect(text, `${lang}.${key}`).not.toContain('—');
    }
});

it('photo counts follow the language', () => {
  expect(uiText('id').photoCount(24)).toBe('24 foto');
  expect(uiText('en').photoCount(1)).toBe('1 photo');
  expect(uiText('en').photoCount(6)).toBe('6 photos');
});

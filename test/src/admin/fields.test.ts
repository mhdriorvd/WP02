import { describe, expect, it } from 'vitest';
import { validateContent, type PortfolioContent } from '../../../shared';
import { FIELDS, SCREENS, screenOfError } from '../../../src/admin/fields';
import { pathKey, setIn, type Path } from '../../../src/admin/paths';
import { maxContent } from '../../fixtures/content';

/** Kunci registri setiap daun konten (nilai primitif atau null), dengan indeks larik menjadi `[]`. */
function leafKeys(value: unknown, path: (string | number)[] = [], out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v, i) => leafKeys(v, [...path, i], out));
  else if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) leafKeys(v, [...path, k], out);
  } else out.add(pathKey(path));
  return out;
}

/** Jalur nyata untuk sebuah kunci registri: setiap `[]` menjadi indeks 0. */
function concretePath(key: string): Path {
  return key.split('.').flatMap((part) => (part.endsWith('[]') ? [part.slice(0, -2), 0] : [part]));
}

/** Teks sepanjang `n` yang lolos format field itu. */
function fitText(key: string, n: number): string {
  if (key === 'contact.email') return `${'a'.repeat(n - '@b.co'.length)}@b.co`;
  return 'a'.repeat(n);
}

describe('admin field registry', () => {
  it('every content field has a main screen and no registry key is stale', () => {
    const leaves = leafKeys(maxContent());
    expect([...leaves].filter((k) => !(k in FIELDS))).toEqual([]);
    expect(Object.keys(FIELDS).filter((k) => !leaves.has(k))).toEqual([]);
  });

  it('every field points at a known screen', () => {
    const ids = new Set(SCREENS.map((s) => s.id));
    expect(Object.entries(FIELDS).filter(([, spec]) => !ids.has(spec.screen))).toEqual([]);
  });

  it('text limits match the validator', () => {
    const base: PortfolioContent = maxContent();
    for (const [key, spec] of Object.entries(FIELDS)) {
      if (spec.max === undefined) continue;
      const path = concretePath(key);
      const at = (n: number) => validateContent(setIn(base, path, fitText(key, n)));
      expect(at(spec.max).ok, `${key} at ${spec.max}`).toBe(true);
      expect(at(spec.max + 1).ok, `${key} at ${spec.max + 1}`).toBe(false);
    }
  });

  it('required text fields are rejected when empty', () => {
    const base = maxContent();
    for (const [key, spec] of Object.entries(FIELDS)) {
      if (!spec.required) continue;
      expect(validateContent(setIn(base, concretePath(key), '')).ok, key).toBe(false);
    }
  });

  it('screenOfError maps validator paths to screens', () => {
    expect(screenOfError('experience.entries[1].end: x')).toBe('experience');
    expect(screenOfError('meta.cv.url: x')).toBe('hero');
    expect(screenOfError('photos[3].alt: x')).toBe('photos');
    expect(screenOfError('Format JSON tidak valid.')).toBeNull();
  });
});

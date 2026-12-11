import { describe, expect, it } from 'vitest';
import { getIn, newItemId, parseErrorPath, pathKey, setIn } from '../../../src/admin/paths';
import { templateContent } from '../../fixtures/content';

describe('admin paths', () => {
  it('setIn copies only along the path', () => {
    const c = templateContent();
    const next = setIn(c, ['experience', 'entries', 0, 'role'], 'X');
    expect(next.experience.entries[0].role).toBe('X');
    expect(c.experience.entries[0].role).not.toBe('X');
    expect(next.education).toBe(c.education);
    expect(next.experience.entries.slice(1)).toEqual(c.experience.entries.slice(1));
    expect(next.experience.entries[1]).toBe(c.experience.entries[1]);
  });

  it('getIn reads nested values and returns undefined for missing ones', () => {
    const c = templateContent();
    expect(getIn(c, ['hero', 'tagline'])).toBe(c.hero.tagline);
    expect(getIn(c, ['experience', 'entries', 99, 'role'])).toBeUndefined();
  });

  it('pathKey replaces indexes with []', () => {
    expect(pathKey(['experience', 'entries', 2, 'duties', 0])).toBe('experience.entries[].duties[]');
    expect(pathKey(['meta', 'cv', 'url'])).toBe('meta.cv.url');
  });

  it('parseErrorPath splits a validator error into path and message', () => {
    expect(parseErrorPath('experience.entries[1].end: tidak boleh sebelum tanggal mulai.')).toEqual({
      path: ['experience', 'entries', 1, 'end'],
      key: 'experience.entries[].end',
      message: 'tidak boleh sebelum tanggal mulai.',
    });
    expect(parseErrorPath('about.paragraphs[0]: wajib diisi.')?.path).toEqual(['about', 'paragraphs', 0]);
    expect(parseErrorPath('Format JSON tidak valid.')).toBeNull();
  });

  it('newItemId makes an id that is not taken yet', () => {
    expect(newItemId('exp', [])).toBe('exp-1');
    expect(newItemId('exp', ['exp-1', 'exp-2'])).toBe('exp-3');
    expect(newItemId('st', ['st1', 'st-1'])).toBe('st-2');
  });
});

// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { isPreviewSearch, PREVIEW_KEY, readPreviewContent, writePreview } from '../../src/lib/preview';
import { templateContent } from '../fixtures/content';

beforeEach(() => localStorage.clear());

describe('preview', () => {
  it('recognises only preview=1', () => {
    expect(isPreviewSearch('?preview=1')).toBe(true);
    expect(isPreviewSearch('?a=2&preview=1')).toBe(true);
    expect(isPreviewSearch('?x=1')).toBe(false);
    expect(isPreviewSearch('?preview=0')).toBe(false);
    expect(isPreviewSearch('')).toBe(false);
  });

  it('returns null for a missing, broken, or invalid draft', async () => {
    expect(await readPreviewContent()).toBeNull();
    localStorage.setItem(PREVIEW_KEY, '{oops');
    expect(await readPreviewContent()).toBeNull();
    const bad = templateContent();
    bad.hero.nameLine1 = '';
    writePreview(bad);
    expect(await readPreviewContent()).toBeNull();
  });

  it('returns a valid draft with the intro turned off', async () => {
    const draft = templateContent();
    draft.hero.tagline = 'Draft pratinjau';
    draft.intro.enabled = true;
    writePreview(draft);
    const read = await readPreviewContent();
    expect(read?.hero.tagline).toBe('Draft pratinjau');
    expect(read?.intro.enabled).toBe(false);
  });
});

import { describe, it, expect } from 'vitest';
import { lanyardCard } from '../../src/lib/lanyard';
import { templateContent } from '../fixtures/content';

describe('lanyardCard', () => {
  // Permintaan owner 2026-12-11: kartu lanyard di hero memakai foto potret About.
  it('uses the About portrait, the full name, and the newest work role', () => {
    const c = templateContent();
    const card = lanyardCard(c);
    expect(card?.photo.id).toBe(c.about.portraitPhotoId);
    expect(card?.name).toBe('M. Rio Rivalda');
    // Owner 2026-12-11: teks kartu diganti dari "IT Support Area" lewat hero.cardRole.
    expect(card?.role).toBe('IT Support and Full-Stack Developer');
  });

  it('falls back to the newest work role when the card text is empty', () => {
    const c = templateContent();
    c.hero.cardRole = '  ';
    // Peran kerja yang masih berjalan, bukan organisasi.
    expect(lanyardCard(c)?.role).toBe('IT Support Area');
  });

  it('leaves the role out when Experience is hidden or has no work entry', () => {
    const c = templateContent();
    c.hero.cardRole = '';
    c.experience.visible = false;
    expect(lanyardCard(c)?.role).toBe('');
    c.experience.visible = true;
    c.experience.entries = c.experience.entries.filter((e) => e.kind !== 'work');
    expect(lanyardCard(c)?.role).toBe('');
  });

  it('has no card without an About portrait', () => {
    const c = templateContent();
    c.about.portraitPhotoId = '';
    expect(lanyardCard(c)).toBeNull();
    c.about.portraitPhotoId = 'tidak-ada';
    expect(lanyardCard(c)).toBeNull();
  });
});

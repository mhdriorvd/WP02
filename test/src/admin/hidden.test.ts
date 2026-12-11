import { describe, expect, it } from 'vitest';
import { hiddenReasons } from '../../../src/admin/todo';
import { templateContent } from '../../fixtures/content';

describe('hiddenReasons', () => {
  it('explains a visible section that has nothing to show', () => {
    const c = templateContent();
    c.services.visible = true;
    c.services.packages = [];
    expect(hiddenReasons(c).services).toBe('Bagian ini tidak tampil karena belum ada paket.');
  });

  it('covers work, gallery, experience, and education', () => {
    const c = templateContent();
    c.work.visible = true;
    c.gallery.visible = true;
    c.experience.visible = true;
    c.education.visible = true;
    c.photos = c.photos.map((p) => ({ ...p, seriesId: null, inMarquee: false }));
    c.experience.entries = [];
    c.education.entries = [];
    const reasons = hiddenReasons(c);
    expect(reasons.work).toBe('Bagian ini tidak tampil karena belum ada seri dengan foto.');
    expect(reasons.gallery).toBe('Bagian ini tidak tampil karena belum ada foto galeri.');
    expect(reasons.experience).toBe('Bagian ini tidak tampil karena belum ada pengalaman.');
    expect(reasons.education).toBe('Bagian ini tidak tampil karena belum ada pendidikan.');
  });

  it('gives no reason for a section the owner turned off', () => {
    const c = templateContent();
    c.work.visible = false;
    c.work.series = [];
    expect(hiddenReasons(c).work).toBeUndefined();
  });

  it('gives no reason for sections that show', () => {
    expect(hiddenReasons(templateContent())).toEqual({});
  });
});

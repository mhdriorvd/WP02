import { describe, expect, it } from 'vitest';
import { hiddenReasons } from '../../../src/admin/todo';
import { templateContent } from '../../fixtures/content';

describe('hiddenReasons', () => {
  it('explains a visible section that has nothing to show', () => {
    const c = templateContent();
    c.services.visible = true;
    c.services.packages = [];
    expect(hiddenReasons(c).services).toBe('This section is hidden because there are no packages yet.');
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
    expect(reasons.work).toBe('This section is hidden because no series has photos yet.');
    expect(reasons.gallery).toBe('This section is hidden because there are no gallery photos yet.');
    expect(reasons.experience).toBe('This section is hidden because there is no experience yet.');
    expect(reasons.education).toBe('This section is hidden because there is no education yet.');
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

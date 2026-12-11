import { it, expect } from 'vitest';
import { sourceBaseName, findSourceFile, galleryFrames, variantSizes, toHex } from '../../scripts/demo-photos.mjs';

it('maps demo photo ids to demo-source base names', () => {
  expect(sourceBaseName('ph-demo-hero01')).toBe('hero');
  expect(sourceBaseName('ph-demo-about01')).toBe('about');
  expect(sourceBaseName('ph-demo-w01')).toBe('wedding-01');
  expect(sourceBaseName('ph-demo-p06')).toBe('portrait-06');
  expect(sourceBaseName('ph-demo-logo-bri-it-support')).toBe('logo-bri-it-support');
  expect(sourceBaseName('ph-demo-s02')).toBe('street-02');
  expect(sourceBaseName('ph-demo-c05')).toBe('commercial-05');
  expect(sourceBaseName('ph-demo-g01')).toBe('gallery-01');
  expect(() => sourceBaseName('ph-demo-x01')).toThrow();
});

it('lists the frame numbers of gallery-only source photos, in order', () => {
  expect(galleryFrames(['gallery-02.jpg', 'Gallery-01.PNG', 'wedding-01.jpg', 'gallery-3.jpg', 'gallery-04.txt'])).toEqual(['01', '02']);
  expect(galleryFrames([])).toEqual([]);
});

it('finds a source file by base name, ignoring case and accepting common extensions', () => {
  expect(findSourceFile('wedding-01', ['WEDDING-01.JPG', 'x.jpg'])).toBe('WEDDING-01.JPG');
  expect(findSourceFile('hero', ['hero.jpeg'])).toBe('hero.jpeg');
  expect(findSourceFile('about', ['about.png', 'about.webp'])).toBe('about.png');
  expect(findSourceFile('hero', ['hero-old.jpg', 'hero.txt'])).toBeNull();
  expect(findSourceFile('hero', [])).toBeNull();
});

it('computes variant sizes on the long side without upscaling', () => {
  expect(variantSizes(6000, 4000)).toEqual({ lg: [2400, 1600], md: [1200, 800], sm: [480, 320] });
  expect(variantSizes(3000, 3750).lg).toEqual([1920, 2400]);
  expect(variantSizes(1000, 800)).toEqual({ lg: [1000, 800], md: [1000, 800], sm: [480, 384] });
});

it('formats a dominant colour as upper-case hex', () => {
  expect(toHex({ r: 14, g: 14, b: 14 })).toBe('#0E0E0E');
  expect(toHex({ r: 232, g: 163, b: 61 })).toBe('#E8A33D');
});

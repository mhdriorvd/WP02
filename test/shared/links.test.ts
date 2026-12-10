// test/shared/links.test.ts
import { it, expect } from 'vitest';
import { instagramProfileUrl } from '../../shared';

it('instagram URL wins over the handle', () =>
  expect(instagramProfileUrl({ instagramUrl: 'https://instagram.com/raka.studio', instagramHandle: 'raka.demo' })).toBe(
    'https://instagram.com/raka.studio',
  ));
it('handle only builds the profile URL', () =>
  expect(instagramProfileUrl({ instagramUrl: '', instagramHandle: 'raka.demo' })).toBe('https://www.instagram.com/raka.demo/'));
it('dots-only handle gives empty', () => expect(instagramProfileUrl({ instagramUrl: '', instagramHandle: '...' })).toBe(''));
it('empty URL and handle give empty', () => expect(instagramProfileUrl({ instagramUrl: '', instagramHandle: '' })).toBe(''));
it('trims whitespace around both fields', () => {
  expect(instagramProfileUrl({ instagramUrl: '  ', instagramHandle: ' raka_demo ' })).toBe('https://www.instagram.com/raka_demo/');
  expect(instagramProfileUrl({ instagramUrl: ' https://instagram.com/x ', instagramHandle: '' })).toBe('https://instagram.com/x');
});
it('handle outside the schema charset gives empty (never builds a URL from it)', () => {
  expect(instagramProfileUrl({ instagramUrl: '', instagramHandle: '@raka' })).toBe('');
  expect(instagramProfileUrl({ instagramUrl: '', instagramHandle: 'raka/../x' })).toBe('');
});

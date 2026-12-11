// test/shared/links.test.ts
import { it, expect } from 'vitest';
import { instagramProfileUrl, socialProfiles } from '../../shared';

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

// Permintaan owner 2026-12-11: hero menampilkan daftar sosmed (Instagram, LinkedIn, Website).
it('lists filled social profiles in a fixed order and skips empty ones', () => {
  const contact = {
    instagramUrl: '',
    instagramHandle: 'raka.demo',
    linkedinUrl: ' https://www.linkedin.com/in/raka ',
    websiteUrl: 'https://raka.my.id',
    tiktokUrl: '',
    youtubeUrl: 'https://www.youtube.com/@raka',
  };
  expect(socialProfiles(contact)).toEqual([
    { id: 'instagram', href: 'https://www.instagram.com/raka.demo/' },
    { id: 'linkedin', href: 'https://www.linkedin.com/in/raka' },
    { id: 'website', href: 'https://raka.my.id' },
    { id: 'youtube', href: 'https://www.youtube.com/@raka' },
  ]);
  expect(socialProfiles({ ...contact, instagramHandle: '', linkedinUrl: '', websiteUrl: '', youtubeUrl: '' })).toEqual([]);
});

// @vitest-environment jsdom
import { afterEach, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { photoSrcSet, type PortfolioContent } from '../../shared';
import { ResponsiveImage } from '../../src/components/ResponsiveImage';

const seed = JSON.parse(readFileSync('public/content.json', 'utf8')) as PortfolioContent;
const photo = seed.photos.find((p) => p.id === 'ph-demo-w01')!;

afterEach(cleanup);

it('renders a lazy image with intrinsic size, srcset, colour and focus point', () => {
  const { getByRole } = render(<ResponsiveImage photo={photo} sizes="50vw" imageBaseUrl="" />);
  const img = getByRole('img');
  expect(img.getAttribute('loading')).toBe('lazy');
  expect(img.getAttribute('width')).toBe(String(photo.w));
  expect(img.getAttribute('height')).toBe(String(photo.h));
  expect(img.getAttribute('srcset')).toBe(photoSrcSet(photo, ''));
  expect(img.getAttribute('sizes')).toBe('50vw');
  expect(img.getAttribute('alt')).toBe(photo.alt);
  expect(img.style.objectPosition).toBe('50% 50%');
  expect(img.style.backgroundColor).not.toBe('');
});

it('priority images are eager with high fetch priority', () => {
  const { getByRole } = render(<ResponsiveImage photo={photo} sizes="100vw" imageBaseUrl="" priority />);
  const img = getByRole('img');
  expect(img.hasAttribute('loading')).toBe(false);
  expect(img.getAttribute('fetchpriority')).toBe('high');
});

it('a failed image keeps its box, colour and alt but drops its sources', () => {
  const { getByRole } = render(<ResponsiveImage photo={photo} sizes="50vw" imageBaseUrl="" />);
  const img = getByRole('img');
  fireEvent.error(img);
  expect(img.hasAttribute('data-failed')).toBe(true);
  expect(img.getAttribute('alt')).toBe(photo.alt);
  expect(img.getAttribute('srcset')).toBeNull();
  expect(img.getAttribute('src')).toBeNull();
  expect(img.getAttribute('width')).toBe(String(photo.w));
  expect(img.style.backgroundColor).not.toBe('');
});

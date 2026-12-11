// @vitest-environment jsdom
import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, within } from '@testing-library/react';
import type { PortfolioContent } from '../../shared';
import { SiteProvider } from '../../src/components/SiteContext';
import { Hero } from '../../src/sections/Hero';
import { uiText } from '../../src/lib/uiText';
import { minContent, templateContent } from '../fixtures/content';

const text = uiText('id');
const config = { imageBaseUrl: '', templateVersion: 'test', supportContact: '' };

function renderHero(content: PortfolioContent) {
  const view = render(
    <SiteProvider content={content} config={config}>
      <Hero />
    </SiteProvider>,
  );
  return within(view.container.querySelector('#home') as HTMLElement);
}

afterEach(cleanup);

describe('Hero', () => {
  it('renders both name lines in one h1, and the photo with high priority', () => {
    const hero = renderHero(templateContent());
    const h1 = hero.getByRole('heading', { level: 1 });
    expect(h1.textContent?.replace(/\s+/g, ' ').trim()).toBe('M. Rio Rivalda');
    const img = hero.getByRole('img');
    expect(img.getAttribute('fetchpriority')).toBe('high');
    expect(img.getAttribute('loading')).toBeNull();
  });

  it('links the CTAs to their live targets', () => {
    const hero = renderHero(templateContent());
    expect(hero.getByRole('link', { name: 'See my work' }).getAttribute('href')).toBe('#work');
    expect(hero.getByRole('link', { name: 'Contact me' }).getAttribute('href')).toBe('#contact');
  });

  it('sends a WhatsApp CTA straight to wa.me', () => {
    const c = templateContent();
    c.hero.secondaryCta = { label: 'Chat', target: 'whatsapp', visible: true };
    const hero = renderHero(c);
    expect(hero.getByRole('link', { name: 'Chat' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
  });

  it('drops a CTA whose target section is hidden', () => {
    const c = templateContent();
    c.work.visible = false;
    const hero = renderHero(c);
    expect(hero.queryByRole('link', { name: 'See my work' })).toBeNull();
  });

  it('shows the CV link only for a safe URL', () => {
    const c = templateContent();
    c.meta.cv = { visible: true, url: 'javascript:alert(1)' };
    expect(renderHero(c).queryByRole('link', { name: text.downloadCv })).toBeNull();
    cleanup();
    c.meta.cv = { visible: true, url: 'https://contoh.com/cv.pdf' };
    expect(renderHero(c).getByRole('link', { name: text.downloadCv }).getAttribute('href')).toBe('https://contoh.com/cv.pdf');
  });

  it('still renders the name when the hero photo is missing', () => {
    const c = minContent();
    c.hero.photoId = 'nope';
    const hero = renderHero(c);
    expect(hero.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(hero.queryByRole('img')).toBeNull();
  });
});

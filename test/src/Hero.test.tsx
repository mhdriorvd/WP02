// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, within } from '@testing-library/react';
import type { PortfolioContent } from '../../shared';
import { SiteProvider } from '../../src/components/SiteContext';
import { Hero } from '../../src/sections/Hero';
import { uiText } from '../../src/lib/uiText';
import { minContent, templateContent } from '../fixtures/content';
import { LANYARD_QUERY } from '../../src/lib/lanyard';

// Kanvas WebGL tidak berjalan di jsdom: yang dites di sini hanya kapan slotnya ada.
vi.mock('../../src/components/HeroLanyard', () => ({ default: () => null }));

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

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Layar selebar desktop: hanya kueri lanyard yang cocok, sisanya (gerak, pointer) tetap false. */
function stubWideScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === LANYARD_QUERY,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe('Hero', () => {
  it('renders both name lines in one h1, and the photo with high priority', () => {
    const hero = renderHero(templateContent());
    const h1 = hero.getByRole('heading', { level: 1 });
    expect(h1.textContent?.replace(/\s+/g, ' ').trim()).toBe('M. Rio Rivalda');
    // Permintaan owner 2026-12-11: nama belakang berwarna aksen lewat penanda `*Rivalda*` di seed.
    expect(h1.querySelector('.text-accent')?.textContent).toBe('Rivalda');
    expect(h1.textContent).not.toContain('*');
    const img = hero.getByRole('img');
    expect(img.getAttribute('fetchpriority')).toBe('high');
    expect(img.getAttribute('loading')).toBeNull();
  });

  it('links the CTAs to their live targets', () => {
    const c = templateContent();
    c.hero.primaryCta = { label: 'See my work', target: 'work' };
    c.hero.secondaryCta = { label: 'Contact me', target: 'contact', visible: true };
    const hero = renderHero(c);
    expect(hero.getByRole('link', { name: 'See my work' }).getAttribute('href')).toBe('#work');
    expect(hero.getByRole('link', { name: 'Contact me' }).getAttribute('href')).toBe('#contact');
  });

  // Permintaan owner 2026-12-11: "CV ATS" ke CV di Google Drive (link diisi owner), lalu daftar sosmed.
  it('seed: CV ATS opens the CV once its link is filled', () => {
    const c = templateContent();
    c.meta.cv = { visible: true, url: '' };
    let hero = renderHero(c);
    // Tanpa link CV, tombol CV ATS tidak tampil (tidak ada tombol mati).
    expect(hero.queryByRole('link', { name: 'CV ATS' })).toBeNull();
    cleanup();

    c.meta.cv = { visible: true, url: 'https://drive.google.com/file/d/contoh/view' };
    hero = renderHero(c);
    expect(hero.getByRole('link', { name: 'CV ATS' }).getAttribute('href')).toBe('https://drive.google.com/file/d/contoh/view');
    // Owner sempat meminta oranye lalu membatalkannya (2026-12-11): CV ATS tetap tombol bergaris.
    expect(hero.getByRole('link', { name: 'CV ATS' }).className).toContain('btn-line');
    // Tombol CV ATS sudah membuka CV, jadi tautan "Unduh CV" kecil tidak digandakan.
    expect(hero.queryByRole('link', { name: text.downloadCv })).toBeNull();
  });

  it('lists the filled social links in the hero instead of a second button', () => {
    const c = templateContent();
    let hero = renderHero(c);
    let list = hero.getByRole('list', { name: text.socialLinks });
    // Seed: Instagram, LinkedIn, dan website yang dikirim owner (website sejak 2026-12-12).
    expect(within(list).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href'), a.getAttribute('target')])).toEqual([
      ['Instagram', 'https://www.instagram.com/mhdriorvd/', '_blank'],
      ['LinkedIn', 'https://id.linkedin.com/in/mhdriorivalda', '_blank'],
      [text.website, 'https://mhdriorvd.my.id/', '_blank'],
    ]);
    expect(hero.queryByRole('link', { name: 'Contact me' })).toBeNull();
    cleanup();

    c.contact.linkedinUrl = 'https://www.linkedin.com/in/contoh';
    c.contact.websiteUrl = 'https://contoh.my.id';
    hero = renderHero(c);
    list = hero.getByRole('list', { name: text.socialLinks });
    expect(within(list).getAllByRole('link').map((a) => a.textContent)).toEqual(['Instagram', 'LinkedIn', text.website]);
    cleanup();

    c.hero.socials = false;
    expect(renderHero(c).queryByRole('list', { name: text.socialLinks })).toBeNull();
  });

  it('sends a WhatsApp CTA straight to wa.me', () => {
    const c = templateContent();
    c.hero.secondaryCta = { label: 'Chat', target: 'whatsapp', visible: true };
    const hero = renderHero(c);
    expect(hero.getByRole('link', { name: 'Chat' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
  });

  it('drops a CTA whose target section is hidden', () => {
    const c = templateContent();
    c.hero.primaryCta = { label: 'See my work', target: 'work' };
    c.work.visible = false;
    const hero = renderHero(c);
    expect(hero.queryByRole('link', { name: 'See my work' })).toBeNull();
  });

  it('shows the CV link only for a safe URL', () => {
    const c = templateContent();
    c.hero.primaryCta = { label: 'See my work', target: 'work' };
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

  // Permintaan owner 2026-12-11: kartu lanyard berfoto yang bisa digerakkan, di sisi kanan hero, desktop saja.
  it('hangs the lanyard on the right on wide screens only, and narrows the name for it', () => {
    let hero = renderHero(templateContent());
    // Layar sempit (matchMedia tidak cocok): tidak ada slot, jadi three.js tidak pernah dimuat.
    expect(hero.queryByTestId('lanyard')).toBeNull();
    cleanup();

    stubWideScreen();
    hero = renderHero(templateContent());
    const slot = hero.getByTestId('lanyard');
    // Hiasan: pembaca layar melewatinya, tautan dan nama tetap di h1 dan daftar sosmed.
    expect(slot.getAttribute('aria-hidden')).toBe('true');
    expect(hero.getByRole('heading', { level: 1 }).className).toContain('lg:max-w-');
  });

  it('has no lanyard and keeps the full-width name without an About portrait', () => {
    stubWideScreen();
    const c = templateContent();
    c.about.portraitPhotoId = '';
    const hero = renderHero(c);
    expect(hero.queryByTestId('lanyard')).toBeNull();
    expect(hero.getByRole('heading', { level: 1 }).className).not.toContain('lg:max-w-');
  });
});

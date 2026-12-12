// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App, resetContentRequestForTests } from '../../src/App';
import { T as adminText } from '../../src/admin/text';
import { formatStat, marqueePhotos, seriesWithPhotos } from '../../src/lib/content';
import { uiText } from '../../src/lib/uiText';
import { minContent, templateContent } from '../fixtures/content';

const text = uiText('id');
const pad2 = (n: number) => String(n).padStart(2, '0');

beforeEach(() => {
  resetContentRequestForTests();
  window.history.pushState({}, '', '/');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App shell', () => {
  it('renders the page immediately from inline content', () => {
    render(<App initialContent={templateContent()} />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Rio');
    expect(screen.queryByText(text.loading)).toBeNull();
  });

  it('shows loading, then the page, when content comes from the network', async () => {
    const seed = JSON.stringify(templateContent());
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(seed, { status: 200 })));
    render(<App />);
    expect(screen.getByRole('status').textContent).toBe(text.loading);
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain('Rio');
  });

  it('shows the error message when content cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('x', { status: 500 })));
    render(<App />);
    expect((await screen.findByRole('alert')).textContent).toBe(text.loadError);
  });

  it('renders the admin app on /admin instead of the public page', async () => {
    window.history.pushState({}, '', '/admin');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ writable: true, authenticated: false, supportContact: '' }), { status: 200 }),
      ),
    );
    const { container } = render(<App initialContent={templateContent()} />);
    // Modul admin dimuat lazy dan cukup besar; impor pertama di mesin lambat bisa lebih dari 1 detik.
    expect(await within(container).findByRole('heading', { name: adminText.loginTitle }, { timeout: 10_000 })).toBeTruthy();
    expect(container.querySelector('#home')).toBeNull();
  });

  it('applies the accent from content', () => {
    const c = templateContent();
    c.theme.accent = 'steel';
    render(<App initialContent={c} />);
    expect(document.body.style.getPropertyValue('--accent')).toBe('#7FA7C9');
  });
});

describe('About', () => {
  const about = (container: HTMLElement) => container.querySelector('#about') as HTMLElement;

  it('shows every stat with its formatted value', () => {
    const c = templateContent();
    const { container } = render(<App initialContent={c} />);
    const items = within(about(container)).getAllByRole('listitem');
    expect(items).toHaveLength(c.about.stats.length);
    c.about.stats.forEach((stat, i) => expect(items[i].textContent).toContain(formatStat(stat, 'id')));
  });

  it('renders no stat list when there are no stats', () => {
    const c = templateContent();
    c.about.stats = [];
    const { container } = render(<App initialContent={c} />);
    expect(within(about(container)).queryByRole('list')).toBeNull();
  });

  it('is left out entirely when hidden', () => {
    const c = templateContent();
    c.about.visible = false;
    const { container } = render(<App initialContent={c} />);
    expect(about(container)).toBeNull();
  });
});

describe('Work', () => {
  const work = (container: HTMLElement) => container.querySelector('#work') as HTMLElement;

  it('renders one button per series that has photos', () => {
    const c = templateContent();
    const { container } = render(<App initialContent={c} />);
    const names = within(work(container))
      .getAllByRole('button', { name: /^Buka seri / })
      .map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual(seriesWithPhotos(c).map((e) => text.openSeries(e.series.title)));
    expect(names).toHaveLength(4);
  });

  it('slides the carousel to the next card with the swipe button, and from the last back to the first', () => {
    const scroll = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scroll;
    try {
      const { container } = render(<App initialContent={templateContent()} />);
      const cards = [...work(container).querySelectorAll<HTMLElement>('[data-series-card]')];
      const button = within(work(container)).getByRole('button', { name: text.swipeNext });
      expect(button.textContent).toBe(text.swipe);
      fireEvent.click(button);
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll.mock.contexts[0]).toBe(cards[1]);
      expect(scroll.mock.calls[0][0]).toMatchObject({ inline: 'start' });

      // Kartu terakhir sudah di awal carousel: ketukan berikutnya kembali ke kartu pertama.
      const track = work(container).querySelector<HTMLElement>('.work-track')!;
      const last = cards.length - 1;
      cards.forEach((card, i) => {
        card.getBoundingClientRect = () => ({ left: (i - last) * 300, right: (i - last) * 300 + 280 }) as DOMRect;
      });
      track.getBoundingClientRect = () => ({ left: 0, right: 390 }) as DOMRect;
      fireEvent.click(button);
      expect(scroll.mock.contexts[1]).toBe(cards[0]);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('opens the series viewer at its first photo, and returns focus to the card', () => {
    const { container } = render(<App initialContent={templateContent()} />);
    const card = within(work(container)).getByRole('button', { name: text.openSeries('Network') });
    fireEvent.click(card);
    const dialog = screen.getByRole('dialog', { name: 'Network' });
    const count = seriesWithPhotos(templateContent()).find((e) => e.series.title === 'Network')!.photos.length;
    expect(within(dialog).getByTestId('viewer-counter').textContent).toBe(`01 / ${pad2(count)}`);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(card);
  });

  it('links on to the gallery only when the gallery is shown', () => {
    const c = templateContent();
    const { container } = render(<App initialContent={c} />);
    // Dua tautan: di ujung trek yang di-pin dan di bawah trek; CSS menampilkan salah satunya (lihat e2e motion).
    const links = within(work(container)).getAllByRole('link', { name: text.toGallery });
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#gallery', '#gallery']);
    cleanup();

    c.gallery.visible = false;
    const second = render(<App initialContent={c} />);
    expect(work(second.container).querySelector('a[href="#gallery"]')).toBeNull();
  });
});

describe('Gallery', () => {
  const gallery = (container: HTMLElement) => container.querySelector('#gallery') as HTMLElement;
  const fakeMatchMedia = (mobile: boolean) =>
    vi.fn((query: string) => ({
      matches: mobile && query.includes('max-width: 767px'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));

  it('splits the marquee photos into the configured rows on desktop', () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia(false));
    const c = templateContent();
    c.gallery.rows = 3;
    const { container } = render(<App initialContent={c} />);
    expect(gallery(container).querySelectorAll('[data-gallery-row]')).toHaveLength(3);
    expect(within(gallery(container)).getAllByRole('button')).toHaveLength(marqueePhotos(c).length);
  });

  it('uses at most two rows on a phone', () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia(true));
    const { container } = render(<App initialContent={templateContent()} />);
    expect(gallery(container).querySelectorAll('[data-gallery-row]')).toHaveLength(2);
  });

  it('names photos without alt text by caption, then by position', () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia(false));
    const c = templateContent();
    const photos = marqueePhotos(c);
    for (const p of c.photos) p.alt = '';
    const withCaption = c.photos.find((p) => p.id === photos[0].id)!;
    withCaption.caption = 'Akad di Lembang';
    const { container } = render(<App initialContent={c} />);
    const g = within(gallery(container));
    expect(g.getByRole('button', { name: text.openPhoto('Akad di Lembang') })).toBeTruthy();
    expect(g.getByRole('button', { name: text.openPhoto(`02 / ${pad2(photos.length)}`) })).toBeTruthy();
  });

  it('opens the lightbox over all marquee photos, at the clicked one', () => {
    vi.stubGlobal('matchMedia', fakeMatchMedia(false));
    const c = templateContent();
    const photos = marqueePhotos(c);
    const { container } = render(<App initialContent={c} />);
    fireEvent.click(within(gallery(container)).getByRole('button', { name: text.openPhoto(photos[4].alt) }));
    expect(within(screen.getByRole('dialog')).getByTestId('viewer-counter').textContent).toBe(`05 / ${pad2(photos.length)}`);
  });
});

describe('Services', () => {
  const services = (container: HTMLElement) => container.querySelector('#services') as HTMLElement;

  it('lists every package without a highlight label by default', () => {
    const c = templateContent();
    const { container } = render(<App initialContent={c} />);
    expect(services(container).querySelectorAll('[data-package]')).toHaveLength(c.services.packages.length);
    expect(services(container).querySelector('[data-highlight]')).toBeNull();
  });

  it('shows the highlight label only on a highlighted package', () => {
    const c = templateContent();
    c.services.packages[1] = { ...c.services.packages[1], highlighted: true, highlightLabel: 'Paling dipilih' };
    const { container } = render(<App initialContent={c} />);
    const labels = services(container).querySelectorAll('[data-highlight]');
    expect(labels).toHaveLength(1);
    expect(labels[0].textContent).toBe('Paling dipilih');
  });

  it('labels a package CTA by the channel it really opens', () => {
    const c = templateContent();
    c.services.packages[0].ctaLabel = '';
    c.contact.whatsappNumber = '';
    c.contact.email = 'halo@contoh.com';
    const { container } = render(<App initialContent={c} />);
    const cta = within(services(container)).getByRole('link', { name: text.emailButton });
    expect(cta.getAttribute('href')).toBe('mailto:halo@contoh.com');
  });

  it('sends the package name along in the WhatsApp message', () => {
    const c = templateContent();
    const first = c.services.packages[0];
    const { container } = render(<App initialContent={c} />);
    const cta = within(services(container)).getByRole('link', { name: first.ctaLabel });
    expect(cta.getAttribute('href')).toContain(encodeURIComponent(first.name));
  });
});

describe('Contact', () => {
  const contact = (container: HTMLElement) => container.querySelector('#contact') as HTMLElement;

  it('offers WhatsApp and Instagram, without an empty mail link', () => {
    const c = templateContent();
    c.contact.instagramHandle = 'contoh.demo';
    const { container } = render(<App initialContent={c} />);
    const wa = within(contact(container)).getByRole('link', { name: new RegExp(text.whatsappButton) });
    expect(wa.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/6281200000000\?text=/);
    expect(contact(container).querySelector('a[href^="https://www.instagram.com/contoh.demo"]')).not.toBeNull();
    expect(contact(container).querySelector('a[href^="mailto:"]')).toBeNull();
  });

  // Permintaan owner 2026-12-11: kanal Kontak seragam dan kecil; CV diganti Website (teks dulu, link menyusul).
  it('lists every channel the same way, with Website as plain text until its link is filled', () => {
    // Seed sudah berisi website owner (2026-12-12); dikosongkan di sini untuk menguji teks sementara.
    const c = templateContent();
    c.contact.websiteUrl = '';
    const { container } = render(<App initialContent={c} />);
    const items = [...contact(container).querySelectorAll('[data-channel]')];
    expect(items.map((li) => li.querySelector('p')!.textContent)).toEqual(['Instagram', 'LinkedIn', text.website]);
    const values = items.map((li) => li.querySelector('[data-channel-value]')!);
    expect(values.map((v) => v.textContent)).toEqual(['@mhdriorvd', 'mhdriorivalda', 'Coming soon']);
    expect(values.map((v) => v.getAttribute('href'))).toEqual(['https://www.instagram.com/mhdriorvd/', 'https://id.linkedin.com/in/mhdriorivalda', null]);
    expect(values[2].tagName).toBe('SPAN');
    // Ukuran sama untuk semua nilai, dan kecil (bukan teks raksasa).
    const sizes = new Set(values.map((v) => v.className.split(' ').filter((c) => /^(lg:)?text-(lg|xl|base|sm|\[)/.test(c)).join(' ')));
    expect(sizes.size).toBe(1);
    expect([...sizes][0]).not.toMatch(/clamp/);
    // CV sudah dibuka tombol CV ATS di hero, jadi tidak diulang di Kontak.
    expect(contact(container).textContent).not.toContain(text.downloadCv);
  });

  it('turns the Website text into a link once the URL is filled', () => {
    const c = templateContent();
    c.contact.websiteUrl = 'https://www.contoh.my.id/';
    const { container } = render(<App initialContent={c} />);
    const site = [...contact(container).querySelectorAll('[data-channel]')].find((li) => li.querySelector('p')!.textContent === text.website)!;
    const value = site.querySelector('[data-channel-value]')!;
    expect(value.tagName).toBe('A');
    expect(value.getAttribute('href')).toBe('https://www.contoh.my.id/');
    // Teks sementara hanya dipakai selama link kosong; setelah diisi yang tampil domainnya.
    expect(value.textContent).toBe('contoh.my.id');
  });

  it('keeps a Download CV link in Contact when no hero button opens the CV', () => {
    const c = templateContent();
    c.hero.primaryCta = { label: 'See my work', target: 'work' };
    const { container } = render(<App initialContent={c} />);
    expect(within(contact(container)).getByRole('link', { name: text.downloadCv }).getAttribute('href')).toBe(c.meta.cv.url);
  });

  // Permintaan owner 2026-12-11: Instagram tanpa efek magnet, rata dengan labelnya; hanya tombol WhatsApp yang bergerak.
  it('gives the magnetic pull to the WhatsApp button only', () => {
    const { container } = render(<App initialContent={templateContent()} />);
    const magnetic = [...contact(container).querySelectorAll('[data-magnetic]')];
    expect(magnetic.map((el) => el.getAttribute('href'))).toEqual([expect.stringMatching(/^https:\/\/wa\.me\//)]);
    expect(contact(container).querySelector('a[href^="https://www.instagram.com/"] [data-magnetic-label]')).toBeNull();
  });

  it('falls back to email when there is no WhatsApp number', () => {
    const { container } = render(<App initialContent={minContent()} />);
    expect(contact(container).querySelector('a[href="mailto:halo@contoh.com"]')).not.toBeNull();
    expect(contact(container).querySelector('a[href*="wa.me"]')).toBeNull();
  });

  it('shows no links at all when every channel is empty', () => {
    const c = minContent();
    c.contact.email = '';
    const { container } = render(<App initialContent={c} />);
    expect(contact(container).querySelectorAll('a')).toHaveLength(0);
    expect(contact(container).textContent).toContain(c.contact.location);
  });

  it('renders the quick form only when it is switched on', () => {
    const c = templateContent();
    const { container } = render(<App initialContent={c} />);
    expect(contact(container).querySelector('form')).toBeNull();
    cleanup();

    c.contact.quickForm = true;
    const open = vi.fn();
    vi.stubGlobal('open', open);
    const second = render(<App initialContent={c} />);
    const form = within(contact(second.container));
    fireEvent.change(form.getByLabelText(text.quickForm.name), { target: { value: 'Dimas' } });
    fireEvent.change(form.getByLabelText(text.quickForm.location), { target: { value: 'Bandung' } });
    fireEvent.click(form.getByRole('button', { name: text.quickForm.submit }));
    expect(open).toHaveBeenCalledTimes(1);
    const url = String(open.mock.calls[0][0]);
    expect(url).toMatch(/^https:\/\/wa\.me\/6281200000000\?text=/);
    expect(decodeURIComponent(url.split('text=')[1])).toContain('Nama: Dimas');
    expect(decodeURIComponent(url.split('text=')[1])).not.toContain('Tanggal:');
  });
});

describe('accent words in headings', () => {
  it('shows the marked phrase in the accent colour without the asterisks', () => {
    const content = templateContent();
    content.about.heading = 'High-integrity *professional*';
    content.contact.heading = 'Open to *Full-Stack* roles';
    render(<App initialContent={content} />);
    const about = document.querySelector('#about h2')!;
    expect(about.textContent).toBe('High-integrity professional');
    expect(about.querySelector('.text-accent')?.textContent).toBe('professional');
    const contact = document.querySelector('#contact h2')!;
    expect(contact.textContent).toBe('Open to Full-Stack roles');
    expect(contact.querySelector('.text-accent')?.textContent).toBe('Full-Stack');
    // Salinan garis memakai potongan yang sama (baris pecah sama) tetapi tanpa warna isi.
    const outline = document.querySelector('#contact [aria-hidden="true"].type-outline')!;
    expect(outline.textContent).toBe('Open to Full-Stack roles');
    expect(outline.querySelector('.text-accent')).toBeNull();
  });
});

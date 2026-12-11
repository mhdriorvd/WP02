// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PortfolioContent } from '../../shared';
import { SiteProvider } from '../../src/components/SiteContext';
import { Navbar } from '../../src/components/Navbar';
import { Footer } from '../../src/components/Footer';
import { uiText } from '../../src/lib/uiText';
import { minContent, templateContent } from '../fixtures/content';

const text = uiText('id');
const config = { imageBaseUrl: '', templateVersion: 'test', supportContact: '' };

function renderChrome(content: PortfolioContent) {
  return render(
    <SiteProvider content={content} config={config}>
      <Navbar />
      <Footer />
    </SiteProvider>,
  );
}

afterEach(cleanup);

function scrollTo(y: number) {
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
  fireEvent.scroll(window);
}

describe('Navbar', () => {
  it('hides while scrolling down past the hero and comes back on the way up or on focus', () => {
    const { container } = renderChrome(templateContent());
    const header = container.querySelector('header')!;
    scrollTo(0);
    expect(header.getAttribute('data-hidden')).toBe('false');
    scrollTo(400);
    scrollTo(700);
    expect(header.getAttribute('data-hidden')).toBe('true');
    scrollTo(600);
    expect(header.getAttribute('data-hidden')).toBe('false');
    scrollTo(900);
    expect(header.getAttribute('data-hidden')).toBe('true');
    fireEvent.focusIn(within(header).getAllByRole('link')[1]);
    expect(header.getAttribute('data-hidden')).toBe('false');
    scrollTo(1300);
    expect(header.getAttribute('data-hidden')).toBe('false');
    scrollTo(0);
  });

  // Permintaan owner 2026-12-11: tombol oranye navbar bertuliskan HIRE ME; kosong = teks UI ("Hubungi"/"Contact").
  it('labels the navbar contact button from content, falling back to the UI text', () => {
    const c = templateContent();
    renderChrome(c);
    expect(screen.getByRole('banner').querySelector('a.btn-accent')!.textContent).toBe('HIRE ME');
    cleanup();
    c.meta.contactButton = ' ';
    renderChrome(c);
    expect(screen.getByRole('banner').querySelector('a.btn-accent')!.textContent).toBe(text.contactButton);
  });

  // Permintaan owner 2026-12-11: logo navbar bertuliskan Portfolio; kosong = nama lengkap.
  it('shows the brand label in the navbar, falling back to the full name', () => {
    const { container } = renderChrome(templateContent());
    const home = container.querySelector('header a[href="#home"]')!;
    expect(home.textContent).toBe('Portfolio');
    cleanup();
    const c = templateContent();
    c.meta.brand = '  ';
    const again = renderChrome(c);
    expect(again.container.querySelector('header a[href="#home"]')!.textContent).toBe('M. Rio Rivalda');
  });

  it('lists only visible sections, in menu order', () => {
    renderChrome(templateContent());
    const nav = screen.getByRole('navigation', { name: text.mainNav });
    const links = within(nav).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(['Tentang', 'Pendidikan', 'Pengalaman', 'Karya', 'Galeri', 'Layanan', 'Kontak']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#about', '#education', '#experience', '#work', '#gallery', '#services', '#contact']);
  });

  it('shows only Kontak when the other sections are empty', () => {
    renderChrome(minContent());
    const nav = screen.getByRole('navigation', { name: text.mainNav });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Kontak']);
  });

  it('points the contact button at WhatsApp, and hides it when there is nowhere to go', () => {
    renderChrome(templateContent());
    const button = screen.getByRole('link', { name: 'HIRE ME' });
    expect(button.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/6281200000000/);
    cleanup();

    const c = minContent();
    c.contact.email = '';
    c.contact.whatsappNumber = '';
    c.contact.visible = false;
    renderChrome(c);
    expect(screen.queryByRole('link', { name: 'HIRE ME' })).toBeNull();
    expect(screen.queryByRole('link', { name: text.contactButton })).toBeNull();
  });

  it('opens the mobile menu as a modal dialog and closes it with Escape', () => {
    renderChrome(templateContent());
    const toggle = screen.getByRole('button', { name: text.menu });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('dialog')).toBeNull();

    toggle.focus();
    fireEvent.click(toggle);
    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(within(dialog).getAllByRole('link').map((a) => a.getAttribute('href'))).toContain('#contact');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('closes the mobile menu when a link is chosen', () => {
    renderChrome(templateContent());
    fireEvent.click(screen.getByRole('button', { name: text.menu }));
    const link = within(screen.getByRole('dialog')).getByRole('link', { name: /Galeri/ });
    fireEvent.click(link);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.location.hash).toBe('#gallery');
  });
});

describe('Navbar, choosing the section already in the address bar', () => {
  it('still scrolls to it', () => {
    window.history.replaceState(null, '', '/#services');
    const target = document.createElement('section');
    target.id = 'services';
    const scroll = vi.fn();
    target.scrollIntoView = scroll;
    document.body.appendChild(target);
    renderChrome(templateContent());
    fireEvent.click(screen.getByRole('button', { name: text.menu }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('link', { name: /Layanan/ }));
    expect(scroll).toHaveBeenCalledTimes(1);
    target.remove();
    window.history.replaceState(null, '', '/');
  });
});

describe('Footer', () => {
  it('fills the year token and links back to the top', () => {
    renderChrome(templateContent());
    const footer = screen.getByRole('contentinfo');
    expect(footer.textContent).toContain(String(new Date().getFullYear()));
    expect(footer.textContent).not.toContain('{year}');
    expect(within(footer).getByRole('link', { name: text.backToTop }).getAttribute('href')).toBe('#home');
  });

  it('shows the admin link only when enabled', () => {
    const c = templateContent();
    c.meta.adminLinkLabel = '';
    c.meta.showFooterAdminLink = false;
    renderChrome(c);
    expect(screen.queryByRole('link', { name: text.admin })).toBeNull();
    cleanup();

    c.meta.showFooterAdminLink = true;
    renderChrome(c);
    expect(screen.getByRole('link', { name: text.admin }).getAttribute('href')).toBe('/admin');
  });

  // Permintaan owner 2026-12-11: tautan CMS di samping teks copyright, hanya bertuliskan "Copyright" agar tidak mencolok.
  it('puts the admin link right after the footer text, with the label from content', () => {
    renderChrome(templateContent());
    const footer = screen.getByRole('contentinfo');
    const link = within(footer).getByRole('link', { name: 'Copyright' });
    expect(link.getAttribute('href')).toBe('/admin');
    const copyright = within(footer).getByText(/© \d{4} M\. Rio Rivalda\./);
    expect(copyright.nextElementSibling).toBe(link);
    // Tampil seperti teks footer biasa: abu-abu, ukuran kecil, tanpa garis bawah.
    expect(link.className).toContain('text-muted');
    expect(link.className).not.toContain('link-underline');
  });
});

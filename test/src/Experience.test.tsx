// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PortfolioContent } from '../../shared';
import { App, resetContentRequestForTests } from '../../src/App';
import { templateContent } from '../fixtures/content';

beforeEach(() => {
  resetContentRequestForTests();
  window.history.pushState({}, '', '/');
});
// Ganti filter bisa menggulir kembali ke awal timeline; jsdom tidak punya window.scrollTo.
beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderExperience(content: PortfolioContent = templateContent()) {
  render(<App initialContent={content} />);
  return document.getElementById('experience');
}

/** Peran (`article`) yang berisi `h4` dengan teks itu. */
function role(section: HTMLElement, title: string): HTMLElement {
  const heading = within(section).getAllByRole('heading', { level: 4 }).find((h) => h.textContent === title);
  return heading!.closest('article')!;
}

const visibleDuties = (list: HTMLElement) => [...list.querySelectorAll('li')].filter((li) => !li.hidden);

describe('Experience', () => {
  it('lists organizations newest first, with computed periods and durations', () => {
    const section = renderExperience()!;
    expect(within(section).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'PT Berca Kawan Sejati',
      'PT Bank Rakyat Indonesia',
      'PT Bank SMBC Indonesia',
      'PT Bank Tabungan Pensiunan Nasional',
      'Centra Mitra Remaja',
      'PMR 070 SMK Tritech Informatika',
    ]);
    expect(section.textContent).toContain('Des 2024 – Mar 2026');
    expect(section.textContent).toContain('1 tahun 4 bulan');
    expect(role(section, 'IT Support Area').textContent).toContain('Okt 2026 – Sekarang');
  });

  it('filters by kind with pressed buttons', () => {
    const section = renderExperience()!;
    const group = within(section).getByRole('group', { name: 'Saring pengalaman' });
    const all = within(group).getByRole('button', { name: 'Semua (6)' });
    expect(all.getAttribute('aria-pressed')).toBe('true');
    const orgs = within(group).getByRole('button', { name: 'Organisasi (2)' });
    fireEvent.click(orgs);
    expect(orgs.getAttribute('aria-pressed')).toBe('true');
    expect(all.getAttribute('aria-pressed')).toBe('false');
    expect(within(section).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Centra Mitra Remaja',
      'PMR 070 SMK Tritech Informatika',
    ]);
    expect(within(group).getByRole('button', { name: 'Kerja (4)' })).toBeTruthy();
  });

  it('shows two duties and reveals the rest with an accessible toggle', () => {
    const section = renderExperience()!;
    const bri = role(section, 'IT Support');
    const list = bri.querySelector('ul')!;
    expect(visibleDuties(list)).toHaveLength(2);
    const toggle = within(bri).getByRole('button', { name: 'Lihat semua 5' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe(list.id);
    fireEvent.click(toggle);
    expect(visibleDuties(list)).toHaveLength(5);
    expect(toggle.textContent).toBe('Lebih sedikit');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(within(role(section, 'IT Support Area')).getByRole('button', { name: 'Lihat semua 4' })).toBeTruthy();
  });

  it('leaves out the list and toggle for a role without duties, and the toggle for two duties', () => {
    const content = templateContent();
    content.experience.entries.find((e) => e.id === 'berca-it-support')!.duties = [];
    const section = renderExperience(content)!;
    const berca = role(section, 'IT Support Area');
    expect(berca.querySelector('ul')).toBeNull();
    expect(within(berca).queryByRole('button')).toBeNull();
    expect(within(role(section, 'Leader')).queryByRole('button')).toBeNull();
  });

  it('shows logos as decoration, and nothing where there is no logo', () => {
    const content = templateContent();
    content.experience.entries.find((e) => e.id === 'bri-it-support')!.logoPhotoId = 'ph-demo-about01';
    const section = renderExperience(content)!;
    const groupOf = (name: string) =>
      within(section).getAllByRole('heading', { level: 3 }).find((h) => h.textContent === name)!.closest('li')!;
    const logo = groupOf('PT Bank Rakyat Indonesia').querySelector('[data-logo] img')!;
    expect(logo.getAttribute('alt')).toBe('');
    expect(groupOf('Centra Mitra Remaja').querySelector('[data-logo]')).toBeNull();
  });

  it('links to the Skills section only while it is shown', () => {
    const section = renderExperience()!;
    expect(within(section).getByRole('link', { name: 'Lihat foto proyek' }).getAttribute('href')).toBe('#work');
    cleanup();
    const content = templateContent();
    content.work.visible = false;
    expect(within(renderExperience(content)!).queryByRole('link', { name: 'Lihat foto proyek' })).toBeNull();
  });

  it('hides the filter for a single kind and the whole section without entries', () => {
    const oneKind = templateContent();
    oneKind.experience.entries = oneKind.experience.entries.filter((e) => e.kind === 'work');
    expect(within(renderExperience(oneKind)!).queryByRole('group')).toBeNull();
    cleanup();
    const empty = templateContent();
    empty.experience.entries = [];
    expect(renderExperience(empty)).toBeNull();
    const nav = screen.getByRole('navigation', { name: 'Navigasi utama' });
    expect(within(nav).queryByRole('link', { name: 'Pengalaman' })).toBeNull();
  });
});

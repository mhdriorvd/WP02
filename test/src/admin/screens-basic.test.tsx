// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { About } from '../../../src/admin/screens/About';
import { Hero } from '../../../src/admin/screens/Hero';
import { Identity } from '../../../src/admin/screens/Identity';
import { NavFooter } from '../../../src/admin/screens/NavFooter';
import { templateContent } from '../../fixtures/content';
import { renderEditor } from './harness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const stat = (id: string) => ({ id, value: 1, suffix: '', label: 'Label' });

describe('Hero screen', () => {
  it('typing in Tagline updates the draft and the counter', () => {
    const { draft } = renderEditor(templateContent(), <Hero />);
    fireEvent.change(screen.getByLabelText(/^Tagline/), { target: { value: 'Halo dunia' } });
    expect(draft().hero.tagline).toBe('Halo dunia');
    expect(screen.getByText('10/140')).toBeTruthy();
  });

  it('edits the CV link on the Hero screen', () => {
    const { draft } = renderEditor(templateContent(), <Hero />);
    fireEvent.change(screen.getByLabelText(/^Tautan CV/), { target: { value: 'https://example.com/cv.pdf' } });
    expect(draft().meta.cv.url).toBe('https://example.com/cv.pdf');
  });
});

describe('About screen', () => {
  it('disables adding a fifth stat', () => {
    const c = templateContent();
    c.about.stats = [stat('s-1'), stat('s-2'), stat('s-3'), stat('s-4')];
    renderEditor(c, <About />);
    expect((screen.getByRole('button', { name: 'Tambah stat' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('Maksimal 4')).toBeTruthy();
  });

  it('adds a stat with a fresh id', () => {
    const c = templateContent();
    c.about.stats = [stat('stat-1')];
    const { draft } = renderEditor(c, <About />);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah stat' }));
    expect(draft().about.stats.map((s) => s.id)).toEqual(['stat-1', 'stat-2']);
  });

  it('asks before deleting a paragraph', () => {
    const c = templateContent();
    c.about.paragraphs = ['Satu', 'Dua'];
    const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirm);
    const { draft } = renderEditor(c, <About />);
    fireEvent.click(screen.getByRole('button', { name: 'Hapus paragraf 1' }));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(draft().about.paragraphs).toEqual(['Satu', 'Dua']);
    fireEvent.click(screen.getByRole('button', { name: 'Hapus paragraf 1' }));
    expect(draft().about.paragraphs).toEqual(['Dua']);
  });

  it('moves a stat down', () => {
    const c = templateContent();
    c.about.stats = [stat('s-1'), stat('s-2')];
    const { draft } = renderEditor(c, <About />);
    fireEvent.click(screen.getByRole('button', { name: 'Turunkan stat 1' }));
    expect(draft().about.stats.map((s) => s.id)).toEqual(['s-2', 's-1']);
  });
});

describe('Identity and Navbar & Footer screens', () => {
  it('shows the share card preview with the site title', () => {
    const c = templateContent();
    c.meta.siteTitle = 'Judul situs tes';
    renderEditor(c, <Identity />);
    expect(screen.getByTestId('share-preview').textContent).toContain('Judul situs tes');
  });

  it('edits the footer text', () => {
    const { draft } = renderEditor(templateContent(), <NavFooter />);
    fireEvent.change(screen.getByLabelText(/^Teks footer/), { target: { value: '© {year} {name}' } });
    expect(draft().meta.footerText).toBe('© {year} {name}');
  });
});

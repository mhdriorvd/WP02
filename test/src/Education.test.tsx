// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, within } from '@testing-library/react';
import type { PortfolioContent } from '../../shared';
import { App, resetContentRequestForTests } from '../../src/App';
import { templateContent } from '../fixtures/content';

beforeEach(() => {
  resetContentRequestForTests();
  window.history.pushState({}, '', '/');
});
afterEach(cleanup);

function renderEducation(content: PortfolioContent = templateContent()) {
  render(<App initialContent={content} />);
  return document.getElementById('education');
}

const cards = (section: HTMLElement) => [...section.querySelectorAll<HTMLElement>('ol > li')];
const milestone = (card: HTMLElement) => card.querySelector<HTMLElement>('[data-milestone]');

describe('Education', () => {
  it('shows one card per school, newest first, with status, period and highlights, without a duration', () => {
    const section = renderEducation()!;
    expect(within(section).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Universitas Potensi Utama',
      'SMK Tritech Informatika',
    ]);
    const [first, second] = cards(section);
    for (const part of ['Lulus', 'Sep 2019 – Okt 2023', "Bachelor's degree in Informatics", 'Networking Security certification'])
      expect(first.textContent).toContain(part);
    expect(second.textContent).toContain('Jun 2016 – Jun 2019');
    // Keputusan owner 2026-12-11: kartu pendidikan tanpa hitungan tahun/bulan.
    expect(section.textContent).not.toMatch(/\d+ (tahun|bulan)/);
    expect(milestone(second)?.textContent).toBe('MikroTik installation test 2019');
    expect(within(section).getByRole('heading', { level: 2 }).textContent).toBe('Informatics engineering');
    expect(milestone(first)?.textContent).toBe('GPA 3.70 / 4.00, cum laude');
    expect(milestone(first)?.className).toContain('text-accent');
    expect(milestone(second)?.className).not.toContain('text-accent');
  });

  it('shows the logo as decoration where there is one', () => {
    const content = templateContent();
    content.education.entries[0].logoPhotoId = 'ph-demo-about01';
    const [first, second] = cards(renderEducation(content)!);
    expect(first.querySelector('[data-logo] img')?.getAttribute('alt')).toBe('');
    expect(second.querySelector('[data-logo]')).toBeNull();
  });

  it('marks a school without an end date as in progress', () => {
    const content = templateContent();
    content.education.entries[0].end = '';
    const [first] = cards(renderEducation(content)!);
    expect(first.textContent).toContain('Sedang berjalan');
    expect(first.textContent).toContain('Sep 2019 – Sekarang');
  });

  it('leaves out an empty milestone, and the section when hidden', () => {
    const content = templateContent();
    content.education.entries[1].milestone = '';
    expect(milestone(cards(renderEducation(content)!)[1])).toBeNull();
    cleanup();
    const hidden = templateContent();
    hidden.education.visible = false;
    expect(renderEducation(hidden)).toBeNull();
  });
});

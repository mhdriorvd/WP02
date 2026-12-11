// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { EducationEntry, ExperienceEntry } from '../../../shared';
import { Education } from '../../../src/admin/screens/Education';
import { Experience } from '../../../src/admin/screens/Experience';
import { templateContent } from '../../fixtures/content';
import { renderEditor } from './harness';

afterEach(cleanup);

function job(id: string, organization: string, start: string, end: string): ExperienceEntry {
  return { id, kind: 'work', organization, location: '', role: 'Staf', start, end, duties: [], workLink: false, logoPhotoId: '' };
}

function school(id: string, institution: string, start: string, end: string): EducationEntry {
  return { id, institution, location: '', degree: 'S1', start, end, milestone: '', highlights: [], logoPhotoId: '' };
}

describe('Experience screen', () => {
  it('lists the most recent entry first whatever the array order', () => {
    const c = templateContent();
    c.experience.entries = [job('exp-1', 'Lama', '2018-01', '2019-01'), job('exp-2', 'Baru', '2023-01', '')];
    renderEditor(c, <Experience />);
    const items = screen.getAllByRole('listitem').filter((li) => li.querySelector('[data-path$=".organization"]'));
    expect(items.map((li) => (li.querySelector('[data-path$=".organization"]') as HTMLInputElement).value)).toEqual([
      'Baru',
      'Lama',
    ]);
  });

  it('shows the duration as help text', () => {
    const c = templateContent();
    c.experience.entries = [job('exp-1', 'Bank', '2024-03', '2024-05')];
    renderEditor(c, <Experience />);
    expect(screen.getByText('Durasi: 3 bulan')).toBeTruthy();
  });

  it('"Masih berjalan" clears the end date and hides its picker', () => {
    const c = templateContent();
    c.experience.entries = [job('exp-1', 'Bank', '2024-03', '2024-05')];
    const { draft } = renderEditor(c, <Experience />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Masih berjalan' }));
    expect(draft().experience.entries[0].end).toBe('');
    expect(screen.queryByRole('combobox', { name: 'Bulan selesai' })).toBeNull();
  });

  it('stores the picked month as YYYY-MM', () => {
    const c = templateContent();
    c.experience.entries = [job('exp-1', 'Bank', '2024-03', '2024-05')];
    const { draft } = renderEditor(c, <Experience />);
    fireEvent.change(screen.getByRole('combobox', { name: 'Bulan mulai' }), { target: { value: '01' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Tahun mulai' }), { target: { value: '2022' } });
    expect(draft().experience.entries[0].start).toBe('2022-01');
  });

  it('disables adding a 13th entry', () => {
    const c = templateContent();
    c.experience.entries = Array.from({ length: 12 }, (_, i) => job(`exp-${i + 1}`, `Org ${i + 1}`, '2020-01', '2020-02'));
    renderEditor(c, <Experience />);
    expect((screen.getByRole('button', { name: 'Tambah pengalaman' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('adds a new ongoing entry starting this month with a fresh id', () => {
    const c = templateContent();
    c.experience.entries = [job('exp-1', 'Bank', '2020-01', '2021-01')];
    const { draft } = renderEditor(c, <Experience />);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah pengalaman' }));
    const added = draft().experience.entries[1];
    const now = new Date();
    expect(added.id).toBe('exp-2');
    expect(added.end).toBe('');
    expect(added.start).toBe(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  });

  it('adds and reorders duties inside an entry', () => {
    const c = templateContent();
    c.experience.entries = [{ ...job('exp-1', 'Bank', '2020-01', '2021-01'), duties: ['A', 'B'] }];
    const { draft } = renderEditor(c, <Experience />);
    fireEvent.click(screen.getByRole('button', { name: 'Turunkan tugas 1' }));
    expect(draft().experience.entries[0].duties).toEqual(['B', 'A']);
    fireEvent.click(screen.getByRole('button', { name: 'Tambah tugas' }));
    expect(draft().experience.entries[0].duties).toHaveLength(3);
  });
});

describe('Education screen', () => {
  it('shows the computed status and edits the milestone', () => {
    const c = templateContent();
    c.education.entries = [school('edu-1', 'Universitas', '2015-08', '2019-08')];
    const { draft } = renderEditor(c, <Education />);
    const entry = screen.getAllByRole('listitem')[0];
    expect(within(entry).getByText('Status: Lulus')).toBeTruthy();
    fireEvent.change(within(entry).getByLabelText(/^Pencapaian/), { target: { value: 'IPK 3,8' } });
    expect(draft().education.entries[0].milestone).toBe('IPK 3,8');
  });
});

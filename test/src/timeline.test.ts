import { describe, expect, it } from 'vitest';
import type { ExperienceEntry } from '../../shared';
import {
  educationStatus,
  formatDuration,
  formatPeriod,
  groupExperience,
  kindCounts,
  monthIndex,
  monthsInclusive,
  showFilter,
  sortByRecency,
} from '../../src/lib/timeline';
import { seedContent } from '../fixtures/content';

const now = new Date(Date.UTC(2026, 11, 11));
const seedEntries = () => seedContent().experience.entries;
const entry = (over: Partial<ExperienceEntry>): ExperienceEntry => ({
  id: 'x',
  kind: 'work',
  organization: 'Bank X',
  location: '',
  role: 'Staff',
  start: '2020-01',
  end: '2020-12',
  duties: [],
  workLink: false,
  logoPhotoId: '',
  ...over,
});

describe('months and durations', () => {
  it('counts months inclusively, like LinkedIn', () => {
    expect(monthIndex('2024-12') - monthIndex('2024-11')).toBe(1);
    expect(monthsInclusive('2024-10', '2024-11', now)).toBe(2);
    expect(monthsInclusive('2024-12', '2026-03', now)).toBe(16);
    expect(monthsInclusive('2020-03', '2024-09', now)).toBe(55);
    expect(monthsInclusive('2026-12', '', now)).toBe(1);
    expect(monthsInclusive('2026-10', '', now)).toBe(3);
  });

  it('writes durations in the page language', () => {
    expect(formatDuration(16, 'en')).toBe('1 year 4 months');
    expect(formatDuration(2, 'en')).toBe('2 months');
    expect(formatDuration(12, 'en')).toBe('1 year');
    expect(formatDuration(1, 'en')).toBe('1 month');
    expect(formatDuration(55, 'id')).toBe('4 tahun 7 bulan');
    expect(formatDuration(12, 'id')).toBe('1 tahun');
  });

  it('writes periods with short month names and an en dash', () => {
    expect(formatPeriod('2024-12', '2026-03', 'en', 'Present')).toBe('Dec 2024 – Mar 2026');
    expect(formatPeriod('2024-12', '2026-03', 'id', 'Sekarang')).toBe('Des 2024 – Mar 2026');
    expect(formatPeriod('2025-01', '', 'en', 'Present')).toBe('Jan 2025 – Present');
  });
});

describe('ordering and grouping', () => {
  it('puts ongoing roles first, then the latest end, then the latest start', () => {
    const shuffled = [...seedEntries()].reverse();
    const sorted = sortByRecency(shuffled);
    expect(sorted.map((e) => e.id)).toEqual([
      'berca-it-support',
      'bri-marketing',
      'bri-it-support',
      'smbc-teller',
      'btpn-back-office',
      'centra-mitra-remaja',
      'pmr-070',
    ]);
    expect(shuffled[0].id).toBe('pmr-070');
    const sameEnd = sortByRecency([entry({ id: 'a', start: '2019-01' }), entry({ id: 'b', start: '2020-05' })]);
    expect(sameEnd.map((e) => e.id)).toEqual(['b', 'a']);
  });

  it('groups consecutive roles at the same organization', () => {
    const a = entry({ id: 'a', organization: 'Bank X', start: '2021-01', end: '2021-06' });
    const b = entry({ id: 'b', organization: ' bank x ', start: '2020-01', end: '2020-12' });
    const c = entry({ id: 'c', organization: 'Bank Y', start: '2020-07', end: '2020-12' });
    expect(groupExperience([a, b], 'all').map((g) => g.roles.map((r) => r.id))).toEqual([['a', 'b']]);
    expect(groupExperience([a, b, c], 'all').length).toBe(3);
    expect(groupExperience(seedEntries(), 'organization').map((g) => g.organization)).toEqual([
      'Centra Mitra Remaja',
      'PMR 070 SMK Tritech Informatika',
    ]);
  });

  it('counts kinds and hides the filter when there is only one kind', () => {
    expect(kindCounts(seedEntries())).toEqual({ work: 5, organization: 2 });
    expect(showFilter(seedEntries())).toBe(true);
    expect(showFilter(seedEntries().filter((e) => e.kind === 'work'))).toBe(false);
    expect(showFilter([])).toBe(false);
  });
});

describe('education status', () => {
  it('derives the status from the end date', () => {
    expect(educationStatus('2023-10', now)).toBe('graduated');
    expect(educationStatus('', now)).toBe('inProgress');
    expect(educationStatus('2027-06', now)).toBe('inProgress');
    expect(educationStatus('2026-12', now)).toBe('graduated');
  });
});

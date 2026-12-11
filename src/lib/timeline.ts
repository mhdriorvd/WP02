// Aturan murni Experience dan Education (Plan 4): tanggal `YYYY-MM`, durasi, urutan, grup, dan status. Tanpa DOM.
import type { ExperienceEntry, ExperienceKind, Lang } from '../../shared';

export type ExperienceFilter = 'all' | ExperienceKind;

export interface ExperienceGroup {
  organization: string;
  kind: ExperienceKind;
  roles: ExperienceEntry[];
}

/** Nomor bulan absolut: `tahun * 12 + (bulan - 1)`. */
export function monthIndex(ym: string): number {
  const [year, month] = ym.split('-').map(Number);
  return year * 12 + (month - 1);
}

function nowIndex(now: Date): number {
  return now.getUTCFullYear() * 12 + now.getUTCMonth();
}

/** Jumlah bulan inklusif (Okt–Nov = 2), seperti LinkedIn. `end` kosong berarti sampai bulan `now`. Minimal 1. */
export function monthsInclusive(start: string, end: string, now: Date): number {
  const last = end === '' ? nowIndex(now) : monthIndex(end);
  return Math.max(1, last - monthIndex(start) + 1);
}

const DURATION_WORDS: Record<Lang, { year: (n: number) => string; month: (n: number) => string }> = {
  en: { year: (n) => `${n} ${n === 1 ? 'year' : 'years'}`, month: (n) => `${n} ${n === 1 ? 'month' : 'months'}` },
  id: { year: (n) => `${n} tahun`, month: (n) => `${n} bulan` },
};

/** Misalnya `1 year 4 months` atau `4 tahun 7 bulan`. */
export function formatDuration(months: number, lang: Lang): string {
  const words = DURATION_WORDS[lang] ?? DURATION_WORDS.id;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [years > 0 ? words.year(years) : '', rest > 0 ? words.month(rest) : ''].filter(Boolean).join(' ');
}

const monthFormats = new Map<Lang, Intl.DateTimeFormat>();

/** Bulan pendek sesuai bahasa: `Dec 2024` / `Des 2024`. */
export function formatMonth(ym: string, lang: Lang): string {
  let format = monthFormats.get(lang);
  if (!format) {
    format = new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'id-ID', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    monthFormats.set(lang, format);
  }
  const index = monthIndex(ym);
  return format.format(Date.UTC(Math.floor(index / 12), index % 12, 1));
}

/** `Dec 2024 – Mar 2026`, atau `Jan 2025 – Present` bila belum selesai. */
export function formatPeriod(start: string, end: string, lang: Lang, present: string): string {
  return `${formatMonth(start, lang)} – ${end === '' ? present : formatMonth(end, lang)}`;
}

/** Yang masih berjalan dulu, lalu tanggal selesai terbaru, lalu tanggal mulai terbaru. Stabil; masukan tidak diubah. */
export function sortByRecency<T extends { start: string; end: string }>(entries: readonly T[]): T[] {
  const endKey = (e: T) => (e.end === '' ? Number.POSITIVE_INFINITY : monthIndex(e.end));
  return [...entries].sort((a, b) => endKey(b) - endKey(a) || monthIndex(b.start) - monthIndex(a.start));
}

const orgKey = (name: string) => name.trim().toLowerCase();

/** Saring menurut jenis, urutkan, lalu gabungkan peran berurutan di organisasi (dan jenis) yang sama. */
export function groupExperience(entries: readonly ExperienceEntry[], filter: ExperienceFilter): ExperienceGroup[] {
  const groups: ExperienceGroup[] = [];
  for (const role of sortByRecency(entries.filter((e) => filter === 'all' || e.kind === filter))) {
    const last = groups.at(-1);
    if (last && last.kind === role.kind && orgKey(last.organization) === orgKey(role.organization)) last.roles.push(role);
    else groups.push({ organization: role.organization, kind: role.kind, roles: [role] });
  }
  return groups;
}

export function kindCounts(entries: readonly ExperienceEntry[]): Record<ExperienceKind, number> {
  const counts: Record<ExperienceKind, number> = { work: 0, organization: 0 };
  for (const e of entries) counts[e.kind] += 1;
  return counts;
}

/** Filter hanya berguna bila ada kedua jenis entri. */
export function showFilter(entries: readonly ExperienceEntry[]): boolean {
  const counts = kindCounts(entries);
  return counts.work > 0 && counts.organization > 0;
}

/** `inProgress` bila belum ada tanggal selesai atau tanggalnya setelah bulan `now`. */
export function educationStatus(end: string, now: Date): 'graduated' | 'inProgress' {
  return end === '' || monthIndex(end) > nowIndex(now) ? 'inProgress' : 'graduated';
}

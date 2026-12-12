// Ringkasan untuk pengguna admin: kenapa bagian yang dinyalakan tidak tampil (spec induk §10.6). Daftar tugas
// Beranda menyusul di Task 11.
import type { PortfolioContent } from '../../shared';
import { visibleSections, type SectionId } from '../lib/content';

const REASONS: Partial<Record<SectionId, string>> = {
  work: 'no series has photos yet',
  gallery: 'there are no gallery photos yet',
  services: 'there are no packages yet',
  experience: 'there is no experience yet',
  education: 'there is no education yet',
};

/** Alasan untuk bagian dengan `visible: true` yang tetap tidak tampil (aturan sama dengan `visibleSections`). */
export function hiddenReasons(content: PortfolioContent): Partial<Record<SectionId, string>> {
  const shown = new Set(visibleSections(content));
  const out: Partial<Record<SectionId, string>> = {};
  for (const [id, reason] of Object.entries(REASONS) as [SectionId, string][]) {
    if (content[id].visible && !shown.has(id)) out[id] = `This section is hidden because ${reason}.`;
  }
  return out;
}

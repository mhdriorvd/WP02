import type { Photo, PortfolioContent } from '../../shared';
import { findPhoto } from './content';
import { sortByRecency } from './timeline';

/** Lanyard hanya di layar selebar `lg`: di HP kartu yang diseret bertabrakan dengan gulir, dan three.js berat. */
export const LANYARD_QUERY = '(min-width: 1024px)';

export interface LanyardCardInfo {
  photo: Photo;
  name: string;
  /** `hero.cardRole`, atau peran kerja terbaru dari Experience; `''` bila keduanya tidak ada. */
  role: string;
}

/** Isi kartu lanyard di hero: foto potret About, nama, dan jabatan. Tanpa potret, tidak ada kartu. */
export function lanyardCard(
  content: Pick<PortfolioContent, 'photos' | 'about' | 'meta' | 'experience' | 'hero'>,
): LanyardCardInfo | null {
  const photo = findPhoto(content, content.about.portraitPhotoId);
  if (!photo) return null;
  const name = content.meta.fullName.trim();
  const cardRole = content.hero.cardRole.trim();
  if (cardRole) return { photo, name, role: cardRole };
  const { experience } = content;
  const newest = experience.visible ? sortByRecency(experience.entries.filter((e) => e.kind === 'work'))[0] : undefined;
  return { photo, name, role: newest?.role.trim() ?? '' };
}

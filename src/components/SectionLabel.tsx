import { sectionNumber, type SectionId } from '../lib/content';
import { useSite } from './SiteContext';

/** Label bab mono, misalnya `03 / 06 · KARYA`. Nomor bab adalah penanda urutan, bukan aksen (DESIGN §2). */
export function SectionLabel({ id, label, className = '' }: { id: SectionId | 'home'; label: string; className?: string }) {
  const { content } = useSite();
  return (
    <p className={`type-mono flex flex-wrap gap-x-3 text-muted ${className}`}>
      <span className="text-text">{sectionNumber(content, id)}</span>
      {label && (
        <>
          <span aria-hidden="true">·</span>
          <span>{label}</span>
        </>
      )}
    </p>
  );
}

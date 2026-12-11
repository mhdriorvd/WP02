import type { Photo } from '../../shared';
import { ResponsiveImage } from './ResponsiveImage';

/**
 * Logo organisasi 48 px di atas warna dominannya sendiri, jadi logo berlatar terang tetap terbaca di tema gelap.
 * Dekoratif (`alt=""`): nama organisasi sudah tertulis di sebelahnya.
 */
export function LogoTile({ photo }: { photo: Photo }) {
  return (
    <span
      className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-sm p-1.5"
      style={{ backgroundColor: photo.color }}
      data-logo
    >
      <ResponsiveImage photo={photo} alt="" sizes="48px" variants={['sm']} fit="contain" className="size-full" />
    </span>
  );
}

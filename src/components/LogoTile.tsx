import type { Photo } from '../../shared';
import { ResponsiveImage } from './ResponsiveImage';

/**
 * Logo organisasi setinggi 48 px di atas warna latarnya sendiri, jadi logo berlatar terang tetap terbaca di tema
 * gelap. Lebar mengikuti logo (logo lebar seperti BRI tidak mengecil di kotak persegi), maksimal 112 px.
 * Dekoratif (`alt=""`): nama organisasi sudah tertulis di sebelahnya.
 */
export function LogoTile({ photo }: { photo: Photo }) {
  return (
    <span
      className="inline-flex h-12 max-w-28 min-w-12 shrink-0 items-center justify-center overflow-hidden rounded-sm px-2 py-1.5"
      style={{ backgroundColor: photo.color }}
      data-logo
    >
      <ResponsiveImage photo={photo} alt="" sizes="112px" variants={['sm']} fit="contain" className="h-full w-auto max-w-full" />
    </span>
  );
}

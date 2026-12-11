import { useState, type CSSProperties } from 'react';
import { photoSrcSet, photoVariantUrl, type Photo, type Variant } from '../../shared';
import { useOptionalSite } from './SiteContext';

interface ResponsiveImageProps {
  photo: Photo;
  /** Ganti `photo.alt`, misalnya `''` untuk gambar dekoratif seperti logo di samping namanya. */
  alt?: string;
  /** Nilai atribut `sizes`, wajib sesuai lebar tampil agar browser memilih varian yang tepat. */
  sizes: string;
  /** Default dari `SiteContext` (`IMAGE_BASE_URL`); isi manual di luar provider. */
  imageBaseUrl?: string;
  variants?: readonly Variant[];
  /** Foto di atas lipatan (hero): tanpa lazy, `fetchpriority="high"`. */
  priority?: boolean;
  fit?: 'cover' | 'contain';
  className?: string;
  style?: CSSProperties;
}

/**
 * `<img>` dengan dimensi asli dari konten (tanpa CLS), `srcset` dari varian, warna dominan sebagai latar selama
 * memuat, dan titik fokus sebagai `object-position`. Bila gagal dimuat, sumber dikosongkan: kotak, warna, dan
 * alt tetap ada, tanpa ikon gambar rusak (Review Focus 2).
 */
export function ResponsiveImage({
  photo,
  alt,
  sizes,
  imageBaseUrl: baseOverride,
  variants = ['sm', 'md', 'lg'],
  priority = false,
  fit = 'cover',
  className,
  style,
}: ResponsiveImageProps) {
  const site = useOptionalSite();
  const imageBaseUrl = baseOverride ?? site?.config.imageBaseUrl ?? '';
  const [failed, setFailed] = useState(false);
  const fallbackVariant: Variant = variants.includes('md') ? 'md' : variants[variants.length - 1] ?? 'md';
  return (
    <img
      src={failed ? undefined : photoVariantUrl(photo, fallbackVariant, imageBaseUrl)}
      srcSet={failed ? undefined : photoSrcSet(photo, imageBaseUrl, variants)}
      sizes={sizes}
      width={photo.w}
      height={photo.h}
      alt={alt ?? photo.alt}
      loading={priority ? undefined : 'lazy'}
      decoding={priority ? undefined : 'async'}
      fetchPriority={priority ? 'high' : undefined}
      data-failed={failed ? '' : undefined}
      onError={() => setFailed(true)}
      className={className}
      style={{
        backgroundColor: photo.color,
        objectFit: fit,
        objectPosition: `${photo.focusX}% ${photo.focusY}%`,
        color: 'transparent',
        ...style,
      }}
    />
  );
}

// Marquee Galeri dan efek B (DESIGN §6): hitungan murni; ticker dan DOM ada di Gallery.

/** Laju dasar per baris, px/s, sesuai pilihan `gallery.speed` di CMS. */
export const MARQUEE_SPEED = { slow: 34, medium: 52 } as const;
/** HP bergerak lebih pelan: layar sempit membuat laju yang sama terasa lebih cepat. */
export const MOBILE_SPEED_FACTOR = 0.7;

/** Jumlah set (asli + salinan) agar trek selalu lebih lebar dari dua kali layar; 0 bila set kosong. */
export function copiesNeeded(setWidth: number, viewportWidth: number): number {
  if (setWidth <= 0) return 0;
  return Math.max(2, Math.ceil((2 * viewportWidth) / setWidth));
}

/** Posisi trek dibungkus ke `(-setWidth, 0]`, sehingga set berikutnya tepat menggantikan set yang keluar. */
export function wrapOffset(x: number, setWidth: number): number {
  let r = x % setWidth;
  if (r > 0) r -= setWidth;
  if (r <= -setWidth) r += setWidth;
  return r + 0;
}

/** Pengali laju dari kecepatan scroll (px/s): 1 saat diam, paling banyak 6. */
export function velocityBoost(v: number): number {
  return 1 + Math.min(Math.abs(v) / 350, 5);
}

/** Kemiringan baris (derajat) melawan arah scroll, dibatasi ±`maxDeg`. */
export function skewFor(v: number, maxDeg: number): number {
  return Math.min(maxDeg, Math.max(-maxDeg, -v / 250)) + 0;
}

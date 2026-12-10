/**
 * Ukuran huruf agar baris terlebar mengisi `available` px: lebar baris diukur sekali pada `refSize`, lalu
 * diskalakan linear (lebar teks sebanding dengan ukuran huruf). Dibulatkan ke bawah ke 0,5 px agar tidak meluber,
 * dan dijepit ke `min`/`max`. Bila belum ada yang terukur (`widthAtRef` 0), hasilnya `max`.
 */
export function fitFontSize(widthAtRef: number, refSize: number, available: number, min: number, max: number): number {
  if (!(widthAtRef > 0)) return max;
  const size = Math.floor(((refSize * available) / widthAtRef) * 2) / 2;
  return Math.min(max, Math.max(min, size));
}

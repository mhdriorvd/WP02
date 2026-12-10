// Efek F (DESIGN §6): foto cover kartu membesar menjadi foto viewer. Hitungan FLIP murni; animasinya di PhotoViewer.

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Bagian kotak yang benar-benar terisi foto `w`×`h` dengan `object-fit: contain`. */
export function containRect(box: Box, w: number, h: number): Box {
  const scale = Math.min(box.width / w, box.height / h);
  const width = w * scale;
  const height = h * scale;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
}

/**
 * Transform yang memindahkan `from` ke posisi dan lebar `to` (pusat ke pusat, skala dari lebar). Hanya transform,
 * sesuai PRD §8.4; selisih rasio kecil antara cover yang dipotong dan foto utuh tidak terlihat selama 0,7 s.
 */
export function flipDelta(from: Box, to: Box): { x: number; y: number; scale: number } {
  return {
    x: to.left + to.width / 2 - (from.left + from.width / 2),
    y: to.top + to.height / 2 - (from.top + from.height / 2),
    scale: to.width / from.width,
  };
}

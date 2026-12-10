// Aturan trek Karya (PRD §9.5), murni agar bisa diuji tanpa peramban.

/** Pin horizontal hanya bila ada cukup seri dan treknya jelas lebih lebar dari layar; selain itu grid biasa. */
export function shouldPinWork(seriesCount: number, trackWidth: number, viewportWidth: number): boolean {
  return seriesCount >= 3 && trackWidth >= 1.5 * viewportWidth;
}

/**
 * Posisi scroll halaman yang menaruh sebuah kartu di tengah layar, untuk fokus keyboard di trek yang di-pin.
 * `cardLeft` dan `trackWidth` diukur dari tepi kiri trek dalam keadaan belum bergeser; `start`/`end` adalah
 * rentang scroll pin.
 */
export function scrollYForCard({
  cardLeft,
  cardWidth,
  trackWidth,
  viewportWidth,
  start,
  end,
}: {
  cardLeft: number;
  cardWidth: number;
  trackWidth: number;
  viewportWidth: number;
  start: number;
  end: number;
}): number {
  const travel = trackWidth - viewportWidth;
  if (travel <= 0) return start;
  const progress = Math.min(1, Math.max(0, (cardLeft + cardWidth / 2 - viewportWidth / 2) / travel));
  return start + progress * (end - start);
}

/**
 * Efek C: kemiringan kartu menghadap pointer. `px`/`py` adalah posisi pointer relatif ke tengah kartu, −0,5…0,5;
 * `max` derajat di tepi kartu.
 */
export function tiltFor(px: number, py: number, max: number): { rotateX: number; rotateY: number } {
  // `0 - …` agar pointer di garis tengah menghasilkan 0, bukan -0.
  return { rotateX: 0 - py * 2 * max, rotateY: px * 2 * max };
}

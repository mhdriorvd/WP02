// Magnetic (DESIGN §6): tautan Kontak tertarik ke pointer di dekatnya. Hitungan murni; quickTo ada di Contact.

const PULL = 0.3;
const MAX_PX = 20;
const RADIUS_FACTOR = 1.4;

const clamp = (v: number) => Math.min(MAX_PX, Math.max(-MAX_PX, v)) + 0;

/** Geser elemen untuk pointer berjarak `dx`/`dy` dari pusatnya; di luar 1,4 × sisi terpanjang tidak bergeser. */
export function magneticOffset(dx: number, dy: number, width: number, height: number): { x: number; y: number } {
  if (Math.hypot(dx, dy) > RADIUS_FACTOR * Math.max(width, height)) return { x: 0, y: 0 };
  return { x: clamp(dx * PULL), y: clamp(dy * PULL) };
}

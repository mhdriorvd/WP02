import { useEffect, useState } from 'react';

/**
 * Scroll-spy: id bagian yang melintasi pita tipis di tengah layar. `null` sebelum ada bagian yang melintas, dan
 * selalu `null` bila IntersectionObserver tidak tersedia (tautan menu tetap berfungsi, hanya tanpa penanda aktif).
 */
export function useActiveSection(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = ids.join(',');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = key
      .split(',')
      .map((id) => (id ? document.getElementById(id) : null))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    // Bagian yang sedang melintasi pita; kosong (misalnya saat hero tampil) berarti tidak ada tautan aktif.
    const inBand = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inBand.add(entry.target.id);
          else inBand.delete(entry.target.id);
        }
        const last = elements.filter((el) => inBand.has(el.id)).at(-1);
        setActive(last ? last.id : null);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [key]);

  return active;
}

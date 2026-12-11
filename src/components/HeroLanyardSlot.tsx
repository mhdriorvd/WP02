import { lazy, Suspense, useEffect, useState, type Ref } from 'react';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { LANYARD_QUERY, type LanyardCardInfo } from '../lib/lanyard';
import { composeLanyardArt, releaseLanyardArt, type LanyardArt } from '../lib/lanyardArt';
import { onIntroDone, resolveIntro } from '../motion/introState';

const loadLanyard = () => import('./HeroLanyard');
const HeroLanyard = lazy(loadLanyard);

/** Tanpa preloader (dimatikan atau gerak dikurangi), kartu menunggu reveal nama hero kira-kira selesai. */
const AFTER_REVEAL_MS = 800;

interface HeroLanyardSlotProps {
  card: LanyardCardInfo | null;
  introEnabled: boolean;
  imageBaseUrl: string;
  brand: string;
  className: string;
  ref?: Ref<HTMLDivElement>;
}

/**
 * Tempat kartu lanyard di hero. Di bawah `lg` atau tanpa foto potret tidak dirender sama sekali, jadi three.js
 * tidak pernah diunduh di HP. Kanvasnya menangkap pointer di seluruh kotaknya: kotak ini harus berhenti di atas
 * tombol dan tautan hero.
 *
 * Urutan muat: semuanya menunggu intro selesai. Setelah itu gambar kartu dan tali (kanvas 2D) dilukis sementara
 * three.js diunduh, lalu WebGL dipasang. Terukur 2026-12-11:
 * - mengunduh three.js selama preloader, atau saat panelnya terbuka, memperlambat intro dari ±4,4 s menjadi 8–13 s
 *   (server dev tanpa cache);
 * - melukis kartu selama preloader menambah long task ±160–200 ms di detik ke-0,7, sehingga TBT Lighthouse desktop
 *   naik dari 15 ke 119 ms dan skornya 96–99, bukan 100 (bundle produksi, tanpa GPU).
 */
export function HeroLanyardSlot({ card, introEnabled, imageBaseUrl, brand, className, ref }: HeroLanyardSlotProps) {
  const wide = useMediaQuery(LANYARD_QUERY);
  const active = wide && card !== null;
  const [introOver, setIntroOver] = useState(false);
  const [art, setArt] = useState<LanyardArt | null>(null);
  const photo = card?.photo;
  const name = card?.name ?? '';
  const role = card?.role ?? '';

  useEffect(() => {
    if (!active || !photo || !introOver) return;
    let alive = true;
    let made: LanyardArt | null = null;
    void composeLanyardArt({ photo, name, role }, imageBaseUrl, brand).then((result) => {
      made = result;
      if (alive) setArt(result);
      else releaseLanyardArt(result);
    });
    return () => {
      alive = false;
      if (made) releaseLanyardArt(made);
    };
  }, [active, introOver, photo, name, role, imageBaseUrl, brand]);

  useEffect(() => {
    if (!active || introOver) return;
    if (resolveIntro(introEnabled).phase === 'done') {
      const timer = window.setTimeout(() => setIntroOver(true), AFTER_REVEAL_MS);
      return () => window.clearTimeout(timer);
    }
    const stop = onIntroDone(() => setIntroOver(true));
    return () => {
      stop();
    };
  }, [active, introOver, introEnabled]);

  if (!active) return null;
  return (
    <div ref={ref} data-testid="lanyard" aria-hidden="true" className={className}>
      {introOver && art && (
        <Suspense fallback={null}>
          <HeroLanyard art={art} />
        </Suspense>
      )}
    </div>
  );
}

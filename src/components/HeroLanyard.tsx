import { useState } from 'react';
import { CARD_COLOR, readAccent, type LanyardArt } from '../lib/lanyardArt';
import Lanyard from '../vendor/react-bits/Lanyard';

interface HeroLanyardProps {
  art: LanyardArt;
}

/**
 * Kartu ID bertali yang bisa diseret, didorong kursor, dan dibalik (klik). Dimuat terpisah (three.js), hanya di
 * desktop. Gerak yang dikurangi ditangani Lanyard sendiri: tanpa ayunan pembuka dan tanpa dorongan.
 */
export default function HeroLanyard({ art }: HeroLanyardProps) {
  const [accent] = useState(readAccent);
  return (
    <Lanyard
      frontImage={art.face}
      cardColor={CARD_COLOR}
      finish="glossy"
      strapColor={accent}
      strapImage={art.strap}
      strapWidth={0.85}
      metal="graphite"
      // Owner 2026-12-11: tali panjang, kartu 15% lebih besar, tepi bawahnya sekitar 70% dari atas layar.
      size={0.575}
      strapLength={0.78}
      // Owner 2026-12-11: kartu masuk dari kanan lalu berayun turun ke kiri (gerak masuk bawaan Lanyard).
      intro
      // Sedikit lebih berat dari bawaan (1) supaya ayunan masuk dengan tali panjang ini tidak terasa lambat.
      gravity={1.3}
      // Tanpa angin, kartu yang sudah diam berhenti dirender (tidak membakar GPU/CPU terus-menerus).
      breeze={0}
      // Owner 2026-12-11: begitu kartu tergantung, ia berayun kiri-kanan selama 4 detik lalu tenang.
      sway={4}
      push={1}
    />
  );
}

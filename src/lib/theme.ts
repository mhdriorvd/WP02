import { ACCENT_PRESETS, type PortfolioContent } from '../../shared';

/** Bahasa dokumen mengikuti konten, juga saat konten datang lewat fetch cadangan (Worker hanya menulis sisipan). */
export function applyLang(lang: PortfolioContent['meta']['lang'], doc: Document = document): void {
  doc.documentElement.lang = lang;
}

/** Terapkan preset aksen (`--accent`) dan toggle grain (`data-grain`) dari konten ke elemen akar. */
export function applyTheme(theme: PortfolioContent['theme'], root: HTMLElement): void {
  const preset = ACCENT_PRESETS[theme.accent] ?? ACCENT_PRESETS.tungsten;
  root.style.setProperty('--accent', preset.hex);
  root.dataset.grain = theme.grain ? 'on' : 'off';
}

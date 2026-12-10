import { ACCENT_PRESETS, type PortfolioContent } from '../../shared';

/** Terapkan preset aksen (`--accent`) dan toggle grain (`data-grain`) dari konten ke elemen akar. */
export function applyTheme(theme: PortfolioContent['theme'], root: HTMLElement): void {
  const preset = ACCENT_PRESETS[theme.accent] ?? ACCENT_PRESETS.tungsten;
  root.style.setProperty('--accent', preset.hex);
  root.dataset.grain = theme.grain ? 'on' : 'off';
}

import type { AccentId } from './schema/types';

export interface AccentPreset {
  name: string;
  hex: string;
}

/**
 * Preset aksen dari PRD §8.1 (sama dengan DESIGN.md). Urutan kunci mengikuti `ACCENT_IDS`.
 * Setiap hex wajib kontras ≥ 4,5:1 terhadap `--bg` #0E0E0E dan `--bg-2` #151515, dan ini
 * dijaga oleh test/shared/accents.test.ts. Bila gagal, naikkan kecerahan hex-nya; ambang tetap.
 */
export const ACCENT_PRESETS: Record<AccentId, AccentPreset> = {
  tungsten: { name: 'Tungsten', hex: '#E8A33D' },
  safelight: { name: 'Safelight', hex: '#FF5A3C' },
  olive: { name: 'Olive Drab', hex: '#A3B15A' },
  steel: { name: 'Steel', hex: '#7FA7C9' },
  bone: { name: 'Bone', hex: '#D9CBB0' },
};

// ---------- kontras WCAG, disalin dari WP01 src/utils/theme.ts ----------

const HEX_COLOR_RE = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

function normalizeHexColor(raw: unknown, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const candidate = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (!HEX_COLOR_RE.test(candidate)) return fallback;
  if (candidate.length === 4) {
    const r = candidate[1];
    const g = candidate[2];
    const b = candidate[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return candidate.toUpperCase();
}

function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHexColor(hex, '#000000');
  const num = parseInt(norm.slice(1), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Rasio kontras WCAG 2.x, 1…21, simetris. Menerima hex 3 atau 6 digit, `#` boleh tidak ada.
 * Hex yang tidak valid dihitung sebagai hitam (perilaku WP01).
 */
export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

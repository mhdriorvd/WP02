import type { Lang, Stat } from '../../shared';
import { formatStat } from '../lib/content';

/** Satu frame counter stat (PRD §9.4): nilai pada `progress` 0–1, diformat sama persis dengan angka statisnya. */
export function statFrame(stat: Pick<Stat, 'value' | 'suffix'>, progress: number, lang: Lang): string {
  const p = Math.min(1, Math.max(0, progress));
  return formatStat({ value: Math.round(stat.value * p), suffix: stat.suffix }, lang);
}

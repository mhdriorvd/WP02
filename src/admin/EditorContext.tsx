import { createContext, useContext } from 'react';
import type { PortfolioContent } from '../../shared';
import type { SiteConfig } from '../lib/siteData';
import type { ScreenId } from './fields';
import type { Path } from './paths';

export interface EditorValue {
  draft: PortfolioContent;
  set(path: Path, value: unknown): void;
  update(fn: (content: PortfolioContent) => PortfolioContent): void;
  /** Pesan error validasi untuk field di `path` persis, atau `null`. */
  errorFor(path: Path): string | null;
  go(screen: ScreenId): void;
  config: SiteConfig;
}

export const EditorContext = createContext<EditorValue | null>(null);

export function useEditor(): EditorValue {
  const value = useContext(EditorContext);
  if (!value) throw new Error('useEditor dipakai di luar Editor.');
  return value;
}

/** Atribut `data-path` dan id elemen field: `experience.entries.1.end`. */
export function pathAttr(path: Path): string {
  return path.join('.');
}

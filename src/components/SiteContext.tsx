import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { PortfolioContent } from '../../shared';
import { visibleSections, type SectionId } from '../lib/content';
import type { SiteConfig } from '../lib/siteData';
import { uiText, type UiText } from '../lib/uiText';

export interface SiteValue {
  content: PortfolioContent;
  config: SiteConfig;
  text: UiText;
  visible: SectionId[];
}

const SiteContext = createContext<SiteValue | null>(null);

export function SiteProvider({ content, config, children }: { content: PortfolioContent; config: SiteConfig; children: ReactNode }) {
  const value = useMemo<SiteValue>(
    () => ({ content, config, text: uiText(content.meta.lang), visible: visibleSections(content) }),
    [content, config],
  );
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteValue {
  const value = useContext(SiteContext);
  if (!value) throw new Error('useSite dipakai di luar SiteProvider');
  return value;
}

/** Untuk komponen yang juga dipakai di luar halaman publik (misalnya tes): `null` bila tidak ada provider. */
export function useOptionalSite(): SiteValue | null {
  return useContext(SiteContext);
}

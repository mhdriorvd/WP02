import type { ComponentType } from 'react';
import type { ScreenId } from '../fields';
import { About } from './About';
import { Hero } from './Hero';
import { Identity } from './Identity';
import { NavFooter } from './NavFooter';

/** Layar yang sudah dibuat. Layar lain menampilkan `T.screenPending`. */
export const SCREEN_COMPONENTS: Partial<Record<ScreenId, ComponentType>> = {
  hero: Hero,
  about: About,
  identity: Identity,
  navFooter: NavFooter,
};

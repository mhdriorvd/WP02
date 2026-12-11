import type { ComponentType } from 'react';
import type { ScreenId } from '../fields';
import { About } from './About';
import { Appearance } from './Appearance';
import { Contact } from './Contact';
import { Education } from './Education';
import { Experience } from './Experience';
import { Gallery } from './Gallery';
import { Hero } from './Hero';
import { Identity } from './Identity';
import { NavFooter } from './NavFooter';
import { Services } from './Services';
import { Work } from './Work';

/** Layar yang sudah dibuat. Layar lain menampilkan `T.screenPending`. */
export const SCREEN_COMPONENTS: Partial<Record<ScreenId, ComponentType>> = {
  hero: Hero,
  about: About,
  experience: Experience,
  education: Education,
  work: Work,
  gallery: Gallery,
  services: Services,
  contact: Contact,
  identity: Identity,
  appearance: Appearance,
  navFooter: NavFooter,
};

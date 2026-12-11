import type { ComponentType } from 'react';
import type { ScreenId } from '../fields';
import { T } from '../text';
import { TextField } from '../ui/fields';

/** Hero sementara: satu field supaya alur simpan bisa diuji. Layar lengkapnya dibuat di Task 7. */
function HeroDraft() {
  return <TextField path={['hero', 'tagline']} label={T.tempTagline} multiline rows={3} />;
}

/** Layar yang sudah dibuat. Layar lain menampilkan `T.screenPending`. */
export const SCREEN_COMPONENTS: Partial<Record<ScreenId, ComponentType>> = {
  hero: HeroDraft,
};

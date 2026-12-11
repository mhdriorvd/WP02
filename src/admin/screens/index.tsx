import type { ComponentType } from 'react';
import type { ScreenId } from '../fields';
import { T } from '../text';
import { useEditor } from '../EditorContext';
import { TextField } from '../ui/fields';
import { FocusPicker } from '../ui/FocusPicker';
import { PhotoPicker } from '../ui/PhotoPicker';

/** Hero sementara: beberapa field supaya alur simpan dan foto bisa diuji. Layar lengkapnya dibuat di Task 7. */
function HeroDraft() {
  const { draft } = useEditor();
  return (
    <>
      <TextField path={['hero', 'tagline']} label={T.tempTagline} multiline rows={3} />
      <PhotoPicker path={['hero', 'photoId']} label={T.tempHeroPhoto} />
      {draft.hero.photoId && <FocusPicker photoId={draft.hero.photoId} />}
    </>
  );
}

/** Layar yang sudah dibuat. Layar lain menampilkan `T.screenPending`. */
export const SCREEN_COMPONENTS: Partial<Record<ScreenId, ComponentType>> = {
  hero: HeroDraft,
};

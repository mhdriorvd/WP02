// Editor setelah login: draft, layar aktif, dan alur Simpan (validasi klien, sesi habis, konflik, error server).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { validateContent, type PortfolioContent } from '../../shared';
import { writePreview } from '../lib/preview';
import type { SiteConfig } from '../lib/siteData';
import { CLIENT_MAX_PHOTOS, logout, saveContent } from './api';
import { clearBackup, useDraft, writeBackup } from './draft';
import { EditorContext, pathAttr, type EditorValue } from './EditorContext';
import { SCREENS, screenOfError, type ScreenId } from './fields';
import { parseErrorPath, type Path } from './paths';
import { SCREEN_COMPONENTS } from './screens';
import { T } from './text';
import { LoginDialog } from './ui/LoginDialog';
import { SaveBar, type Notice } from './ui/SaveBar';
import { Shell } from './ui/Shell';

interface EditorProps {
  content: PortfolioContent;
  etag: string;
  /** Draft cadangan yang dipulihkan, bila ada. */
  restored?: PortfolioContent;
  config: SiteConfig;
  onLoggedOut(): void;
  /** Muat ulang konten dari server (setelah konflik); cadangan sudah ditulis. */
  onReload(): void;
}

interface FieldError {
  path: Path;
  message: string;
}

const screenLabel = (id: ScreenId) => SCREENS.find((s) => s.id === id)?.label ?? id;

export function Editor({ content, etag, restored, config, onLoggedOut, onReload }: EditorProps) {
  const { state, set: setDraftValue, update, markSaved } = useDraft({ content, etag, draft: restored });
  const [screen, setScreen] = useState<ScreenId>('home');
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saving, setSaving] = useState(false);
  const [relogin, setRelogin] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const retried = useRef(false);

  const go = useCallback((next: ScreenId) => {
    setScreen(next);
    window.scrollTo({ top: 0 });
  }, []);

  const set = useCallback(
    (path: Path, value: unknown) => {
      setDraftValue(path, value);
      // Error field hilang begitu field itu diubah; validasi berikutnya terjadi saat Simpan.
      setFieldError((e) => (e && pathAttr(e.path) === pathAttr(path) ? null : e));
    },
    [setDraftValue],
  );

  /** Tampilkan error validator: buka layarnya, tandai field, dan fokuskan. */
  const showValidationError = useCallback(
    (error: string, lead: string = T.notSaved) => {
      const parsed = parseErrorPath(error);
      const target = screenOfError(error);
      if (parsed && target) {
        setFieldError({ path: parsed.path, message: parsed.message });
        setNotice({ kind: 'error', message: T.invalidNotice(lead, screenLabel(target), parsed.message) });
        go(target);
        setFocusRequest((n) => n + 1);
      } else {
        setFieldError(null);
        setNotice({ kind: 'error', message: T.invalidNoticeGeneral(lead, error) });
      }
    },
    [go],
  );

  useEffect(() => {
    if (focusRequest === 0 || !fieldError) return;
    const el = document.querySelector<HTMLElement>(`[data-path="${CSS.escape(pathAttr(fieldError.path))}"]`);
    el?.focus();
    el?.scrollIntoView?.({ block: 'center' });
    // Hanya saat ada permintaan fokus baru (atau layarnya baru terbuka), bukan setiap kali field error berubah.
  }, [focusRequest, screen]);

  const save = useCallback(async () => {
    if (saving) return;
    const sent = state.draft;
    const valid = validateContent(sent, { maxPhotos: CLIENT_MAX_PHOTOS });
    if (!valid.ok) {
      showValidationError(valid.error);
      return;
    }
    setSaving(true);
    setNotice(null);
    const result = await saveContent(valid.content, state.etag);
    setSaving(false);
    if (result.ok) {
      retried.current = false;
      setFieldError(null);
      markSaved(valid.content, result.value.etag, sent);
      setNotice({ kind: 'saved' });
      return;
    }
    switch (result.kind) {
      case 'unauthorized':
        if (!retried.current) {
          setRelogin(true);
          return;
        }
        retried.current = false;
        setNotice({ kind: 'error', message: result.message });
        return;
      case 'conflict':
        writeBackup({ etag: state.etag, at: new Date().toISOString(), content: sent });
        setNotice({ kind: 'conflict', message: result.message });
        return;
      case 'invalid':
        showValidationError(result.message);
        return;
      default:
        setNotice({ kind: 'error', message: result.message });
    }
  }, [saving, state.draft, state.etag, markSaved, showValidationError]);

  // Setelah login ulang, simpan diulang sekali dengan draft terbaru.
  const [retryRequest, setRetryRequest] = useState(0);
  useEffect(() => {
    if (retryRequest === 0) return;
    void save();
  }, [retryRequest]);

  /** Draft yang valid dibuka di tab baru; draft yang tidak valid ditandai seperti saat Simpan. */
  function preview() {
    const valid = validateContent(state.draft, { maxPhotos: CLIENT_MAX_PHOTOS });
    if (!valid.ok) {
      showValidationError(valid.error, T.previewBlocked);
      return;
    }
    writePreview(valid.content);
    window.open('/?preview=1', '_blank', 'noopener');
  }

  async function signOut() {
    if (state.dirty && !window.confirm(T.logoutDirty)) return;
    await logout();
    clearBackup();
    onLoggedOut();
  }

  function reload() {
    writeBackup({ etag: state.etag, at: new Date().toISOString(), content: state.draft });
    onReload();
  }

  const value = useMemo<EditorValue>(
    () => ({
      draft: state.draft,
      set,
      update,
      errorFor: (path) => (fieldError && pathAttr(fieldError.path) === pathAttr(path) ? fieldError.message : null),
      go,
      config,
    }),
    [state.draft, set, update, fieldError, go, config],
  );

  const Screen = SCREEN_COMPONENTS[screen];

  return (
    <EditorContext.Provider value={value}>
      <Shell
        screen={screen}
        onGo={go}
        header={(openMenu) => (
          <SaveBar
            dirty={state.dirty}
            saving={saving}
            notice={notice}
            onSave={() => void save()}
            onPreview={preview}
            onLogout={() => void signOut()}
            onReload={reload}
            onMenu={openMenu}
          />
        )}
      >
        <h1 className="type-display text-3xl sm:text-4xl">{screenLabel(screen)}</h1>
        {Screen ? <Screen /> : <p className="text-muted">{T.screenPending}</p>}
      </Shell>
      <LoginDialog
        open={relogin}
        onLoggedIn={() => {
          setRelogin(false);
          retried.current = true;
          setRetryRequest((n) => n + 1);
        }}
        onCancel={() => setRelogin(false)}
      />
    </EditorContext.Provider>
  );
}

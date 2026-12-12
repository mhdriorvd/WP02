// Panel admin di /admin (dimuat lazy dari App.tsx, jadi tidak pernah diunduh halaman publik).
// Urutan: status server → belum dikonfigurasi / Masuk / muat konten → tawaran pulihkan cadangan → Editor.
import { useCallback, useEffect, useState } from 'react';
import type { PortfolioContent } from '../../shared';
import { getSiteConfig } from '../lib/siteData';
import { getStatus, loadContent } from './api';
import { clearBackup, readBackup, type Backup } from './draft';
import { Editor } from './Editor';
import { Login } from './screens/Login';
import { T } from './text';

type Phase =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'notConfigured'; missing: string[] }
  | { kind: 'login' }
  | { kind: 'restore'; content: PortfolioContent; etag: string; backup: Backup }
  | { kind: 'editor'; content: PortfolioContent; etag: string; restored?: PortfolioContent; session: number };

const same = (a: PortfolioContent, b: PortfolioContent) => JSON.stringify(a) === JSON.stringify(b);

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="grid min-h-svh place-items-center p-4">
      <div className="grid w-full max-w-md gap-5 border border-line bg-bg-2 p-6">{children}</div>
    </main>
  );
}

export default function AdminApp() {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [supportContact, setSupportContact] = useState('');
  const [config] = useState(getSiteConfig);

  useEffect(() => {
    document.title = T.title;
    document.documentElement.lang = 'en';
  }, []);

  const openSession = useCallback(async () => {
    setPhase({ kind: 'loading' });
    const loaded = await loadContent();
    if (!loaded.ok) {
      setPhase(loaded.kind === 'unauthorized' ? { kind: 'login' } : { kind: 'error', message: loaded.message });
      return;
    }
    const { content, etag } = loaded.value;
    const backup = readBackup();
    if (backup && !same(backup.content, content)) setPhase({ kind: 'restore', content, etag, backup });
    else setPhase({ kind: 'editor', content, etag, session: Date.now() });
  }, []);

  const start = useCallback(async () => {
    setPhase({ kind: 'loading' });
    const status = await getStatus();
    if (!status.ok) {
      setPhase({ kind: 'error', message: status.message });
      return;
    }
    setSupportContact(status.value.supportContact);
    if (!status.value.writable) setPhase({ kind: 'notConfigured', missing: status.value.missingConfig ?? [] });
    else if (!status.value.authenticated) setPhase({ kind: 'login' });
    else await openSession();
  }, [openSession]);

  useEffect(() => {
    void start();
  }, [start]);

  switch (phase.kind) {
    case 'loading':
      return (
        <main id="main" className="grid min-h-svh place-items-center p-6">
          <p role="status" className="type-mono text-muted">
            {T.loading}
          </p>
        </main>
      );
    case 'error':
      return (
        <Centered>
          <p role="alert">{phase.message}</p>
          <button type="button" onClick={() => void start()} className="btn-line justify-self-start">
            {T.retry}
          </button>
        </Centered>
      );
    case 'notConfigured':
      return (
        <Centered>
          <h1 className="text-2xl font-semibold">{T.notConfiguredTitle}</h1>
          <p>{T.notConfiguredBody}</p>
          <ul className="grid gap-1">
            {phase.missing.map((name) => (
              <li key={name}>
                <code className="type-mono">{name}</code>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">{T.notConfiguredHelp}</p>
        </Centered>
      );
    case 'login':
      return <Login supportContact={supportContact} onLoggedIn={() => void openSession()} />;
    case 'restore':
      return (
        <Centered>
          <h1 className="text-2xl font-semibold">{T.restoreTitle}</h1>
          <p>{T.restoreBody(formatTime(phase.backup.at))}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="btn-accent"
              onClick={() =>
                setPhase({
                  kind: 'editor',
                  content: phase.content,
                  etag: phase.etag,
                  restored: phase.backup.content,
                  session: Date.now(),
                })
              }
            >
              {T.restoreYes}
            </button>
            <button
              type="button"
              className="btn-line"
              onClick={() => {
                clearBackup();
                setPhase({ kind: 'editor', content: phase.content, etag: phase.etag, session: Date.now() });
              }}
            >
              {T.restoreNo}
            </button>
          </div>
        </Centered>
      );
    case 'editor':
      return (
        <Editor
          key={phase.session}
          content={phase.content}
          etag={phase.etag}
          restored={phase.restored}
          config={config}
          onLoggedOut={() => setPhase({ kind: 'login' })}
          onReload={() => void openSession()}
        />
      );
  }
}

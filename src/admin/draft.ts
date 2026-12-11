// Draft konten di memori (spesifikasi induk §10.3 "Perilaku umum"): semua edit masuk ke sini, dicadangkan ke
// localStorage selama belum disimpan, dan ada peringatan sebelum menutup tab.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { migrateContent, validateContent, type PortfolioContent } from '../../shared';
import { CLIENT_MAX_PHOTOS } from './api';
import { setIn, type Path } from './paths';

export const BACKUP_KEY = 'wp02-cms-backup';
export const BACKUP_INTERVAL_MS = 5000;

export interface Backup {
  etag: string;
  at: string;
  content: PortfolioContent;
}

export interface DraftState {
  saved: PortfolioContent;
  draft: PortfolioContent;
  etag: string;
  dirty: boolean;
}

function storageOf(storage?: Storage): Storage | null {
  try {
    return storage ?? window.localStorage;
  } catch {
    return null;
  }
}

/** Cadangan yang masih bisa dipakai, atau `null` bila tidak ada, rusak, atau kontennya tidak lolos validasi. */
export function readBackup(storage?: Storage): Backup | null {
  try {
    const raw = storageOf(storage)?.getItem(BACKUP_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const { etag, at, content } = parsed as Record<string, unknown>;
    if (typeof etag !== 'string' || typeof at !== 'string') return null;
    const migrated = migrateContent(content);
    if (!migrated.ok) return null;
    const valid = validateContent(migrated.content, { maxPhotos: CLIENT_MAX_PHOTOS });
    return valid.ok ? { etag, at, content: valid.content } : null;
  } catch {
    return null;
  }
}

export function writeBackup(backup: Backup, storage?: Storage): void {
  try {
    storageOf(storage)?.setItem(BACKUP_KEY, JSON.stringify(backup));
  } catch {
    // Penyimpanan penuh atau diblokir (mode privat): draft tetap ada di memori.
  }
}

export function clearBackup(storage?: Storage): void {
  try {
    storageOf(storage)?.removeItem(BACKUP_KEY);
  } catch {
    // Lihat writeBackup.
  }
}

const same = (a: PortfolioContent, b: PortfolioContent) => a === b || JSON.stringify(a) === JSON.stringify(b);

export interface DraftApi {
  state: DraftState;
  set(path: Path, value: unknown): void;
  update(fn: (content: PortfolioContent) => PortfolioContent): void;
  replace(content: PortfolioContent): void;
  /**
   * Konten sudah tersimpan dengan `etag` baru. Bila `sent` diberikan dan draft sudah diedit lagi sejak `sent` dikirim,
   * draft yang lebih baru itu tetap dipakai (dan tetap belum tersimpan).
   */
  markSaved(content: PortfolioContent, etag: string, sent?: PortfolioContent): void;
}

/** `draft` (opsional) membuka editor dengan draft lain dari konten tersimpan, misalnya cadangan yang dipulihkan. */
export function useDraft(initial: { content: PortfolioContent; etag: string; draft?: PortfolioContent }): DraftApi {
  const [saved, setSaved] = useState(initial.content);
  const [draft, setDraft] = useState(initial.draft ?? initial.content);
  const [etag, setEtag] = useState(initial.etag);
  const dirty = useMemo(() => !same(saved, draft), [saved, draft]);

  const set = useCallback((path: Path, value: unknown) => setDraft((d) => setIn(d, path, value)), []);
  const update = useCallback((fn: (c: PortfolioContent) => PortfolioContent) => setDraft((d) => fn(d)), []);
  const replace = useCallback((content: PortfolioContent) => setDraft(content), []);
  const markSaved = useCallback((content: PortfolioContent, nextEtag: string, sent?: PortfolioContent) => {
    setSaved(content);
    setDraft((d) => (sent === undefined || d === sent ? content : d));
    setEtag(nextEtag);
    clearBackup();
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const timer = window.setInterval(
      () => writeBackup({ etag, at: new Date().toISOString(), content: draft }),
      BACKUP_INTERVAL_MS,
    );
    return () => window.clearInterval(timer);
  }, [dirty, draft, etag]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return { state: { saved, draft, etag, dirty }, set, update, replace, markSaved };
}

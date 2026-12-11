import { T } from '../text';

export type Notice =
  | { kind: 'saved' }
  | { kind: 'error'; message: string }
  | { kind: 'conflict'; message: string };

interface SaveBarProps {
  dirty: boolean;
  saving: boolean;
  notice: Notice | null;
  onSave(): void;
  onPreview(): void;
  onLogout(): void;
  onReload(): void;
  onMenu(): void;
}

/** Header admin: status simpan, tombol aksi, dan pesan hasil simpan terakhir. */
export function SaveBar({ dirty, saving, notice, onSave, onPreview, onLogout, onReload, onMenu }: SaveBarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
        <button type="button" onClick={onMenu} className="btn-line px-4 lg:hidden">
          {T.menu}
        </button>
        <p role="status" className="min-w-0 flex-1 text-sm text-muted">
          {dirty ? T.statusDirty : T.statusSaved}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onPreview} className="btn-line px-4">
            {T.preview}
          </button>
          <a href="/" target="_blank" rel="noopener" className="btn-line px-4">
            {T.viewSite}
          </a>
          <button type="button" onClick={onLogout} className="btn-line px-4">
            {T.logout}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="btn-accent disabled:opacity-60"
          >
            {saving ? T.saving : T.save}
          </button>
        </div>
      </div>
      {notice && (
        <div
          role={notice.kind === 'saved' ? 'status' : 'alert'}
          className={`flex flex-wrap items-center gap-3 border-t border-line px-4 py-2 text-sm sm:px-6 ${
            notice.kind === 'saved' ? 'text-muted' : 'bg-surface font-medium'
          }`}
        >
          <span className="min-w-0 flex-1">{notice.kind === 'saved' ? T.savedNotice : notice.message}</span>
          {notice.kind === 'conflict' && (
            <button type="button" onClick={onReload} className="btn-line min-h-11 px-4 py-1">
              {T.conflictReload}
            </button>
          )}
        </div>
      )}
    </header>
  );
}

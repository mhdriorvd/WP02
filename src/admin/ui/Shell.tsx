import { useState, type ReactNode } from 'react';
import type { ScreenId } from '../fields';
import { T } from '../text';
import { Modal } from './Modal';
import { Nav } from './Nav';

interface ShellProps {
  screen: ScreenId;
  onGo(screen: ScreenId): void;
  /** Header; menerima fungsi pembuka menu untuk tombol "Menu" di layar sempit. */
  header(openMenu: () => void): ReactNode;
  children: ReactNode;
}

/** Navigasi tetap di kiri mulai 1024 px; di bawahnya navigasi dibuka dari tombol "Menu" sebagai panel modal. */
export function Shell({ screen, onGo, header, children }: ShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const go = (next: ScreenId) => {
    setMenuOpen(false);
    onGo(next);
  };

  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-line bg-bg-2 lg:sticky lg:top-0 lg:block lg:h-svh lg:overflow-y-auto">
        <p className="type-mono px-6 pt-6 pb-4 text-muted">{T.title}</p>
        <div className="px-3 pb-6">{!menuOpen && <Nav current={screen} onGo={go} />}</div>
      </aside>
      <div className="min-w-0">
        {header(() => setMenuOpen(true))}
        <main id="main" className="mx-auto grid max-w-3xl gap-8 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
      <Modal
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={T.menu}
        hideTitle
        className="fixed inset-y-0 left-0 m-0 h-full max-h-none w-[min(20rem,85vw)] overflow-y-auto"
      >
        <button type="button" onClick={() => setMenuOpen(false)} className="btn-line justify-self-start px-4">
          {T.closeMenu}
        </button>
        <Nav current={screen} onGo={go} />
      </Modal>
    </div>
  );
}

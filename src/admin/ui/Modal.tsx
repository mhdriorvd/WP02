// Dialog modal dari elemen <dialog> bawaan: `showModal()` membuat sisa halaman tidak bisa difokus (fokus terkunci)
// dan Esc memicu `cancel`, yang diteruskan ke `onClose`.
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose(): void;
  title: string;
  /** Sembunyikan judul secara visual (tetap jadi nama dialog untuk pembaca layar). */
  hideTitle?: boolean;
  className?: string;
  children: ReactNode;
}

export function Modal({ open, onClose, title, hideTitle, className = '', children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // Klik di latar (di luar isi dialog) menutup dialog.
        if (event.target === ref.current) onClose();
      }}
      className={`border border-line bg-bg-2 p-0 text-text backdrop:bg-black/70 ${className}`}
    >
      {open && (
        <div className="grid gap-5 p-5 sm:p-6">
          <h2 id={titleId} className={hideTitle ? 'sr-only' : 'text-lg font-semibold'}>
            {title}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  );
}

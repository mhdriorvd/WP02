import { useEffect, type RefObject } from 'react';
import { pauseScroll } from '../motion/smoothScroll';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

interface UseModalDialogOptions {
  open: boolean;
  dialogRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onClose: () => void;
  onArrowLeft?: () => void;
  onArrowRight?: () => void;
}

/**
 * Provides WCAG-compliant modal focus trapping, focus restoration, Escape close, and background scroll lock.
 */
export function useModalDialog({
  open,
  dialogRef,
  initialFocusRef,
  onClose,
  onArrowLeft,
  onArrowRight,
}: UseModalDialogOptions) {
  useEffect(() => {
    if (!open) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Lenis menggulir lewat transform JS, jadi `overflow: hidden` saja tidak menghentikan wheel.
    const releaseScroll = pauseScroll();

    const focusTarget = initialFocusRef?.current ?? dialogRef.current;
    focusTarget?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'ArrowRight' && onArrowRight) {
        event.preventDefault();
        onArrowRight();
        return;
      }

      if (event.key === 'ArrowLeft' && onArrowLeft) {
        event.preventDefault();
        onArrowLeft();
        return;
      }

      if (event.key !== 'Tab') return;
      const container = dialogRef.current;
      if (!container) return;

      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !container.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !container.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      releaseScroll();
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [open, dialogRef, initialFocusRef, onClose, onArrowLeft, onArrowRight]);
}

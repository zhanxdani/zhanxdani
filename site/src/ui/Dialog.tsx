import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { usePark } from '../experience/park';

/**
 * A window that wants an answer before anything else. The keyboard is in it from the start, but on none of its buttons: whoever
 * has just been running and hopping would press one by accident. Tab goes round inside, unless the table is in front, and
 * afterwards the keyboard is back where it was, or at the phone's menu, if the window was opened from there.
 */
export function Dialog({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = box.current!, came = document.activeElement as HTMLElement | null;
    el.focus({ preventScroll: true });
    const round = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || usePark.getState().parked) return;
      const all = [...el.querySelectorAll<HTMLElement>('button, a[href], input')], here = document.activeElement;
      const [end, next] = e.shiftKey ? [all[0], all[all.length - 1]] : [all[all.length - 1], all[0]];
      if (el.contains(here) && here !== end && !(e.shiftKey && here === el)) return;
      e.preventDefault();
      next?.focus();
    };
    window.addEventListener('keydown', round);
    return () => {
      window.removeEventListener('keydown', round);
      // (a moment later: the phone's menu may be on its way back into the page just now)
      queueMicrotask(() => {
        if (document.activeElement !== document.body) return;
        (came?.isConnected && came !== document.body ? came : document.querySelector<HTMLElement>('.pb-more'))?.focus({ preventScroll: true });
      });
    };
  }, []);
  return <section ref={box} className={className} role="dialog" aria-modal aria-label={label} tabIndex={-1} onClick={(e) => e.stopPropagation()}>{children}</section>;
}

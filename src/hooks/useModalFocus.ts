import { useEffect } from 'react';

const FOCUSABLE = 'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Moves focus into any open modal, keeps Tab inside it, and restores focus on close. */
export function useModalFocus() {
  useEffect(() => {
    let active: Element | null = null;
    let opener: HTMLElement | null = null;
    let lastOutside: HTMLElement | null = null;
    const top = () => Array.from(document.querySelectorAll('[aria-modal="true"]')).pop() ?? null;
    const items = (el: Element) =>
      Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.getClientRects().length > 0);
    const sync = () => {
      const modal = top();
      if (modal === active) return;
      if (modal) {
        if (!active) opener = lastOutside;
        if (!modal.contains(document.activeElement)) items(modal)[0]?.focus();
      } else if (opener?.isConnected) opener.focus();
      active = modal;
    };
    const onFocus = (e: FocusEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('[aria-modal="true"]')) lastOutside = t;
    };
    const onKey = (e: KeyboardEvent) => {
      const modal = top();
      if (e.key !== 'Tab' || !modal) return;
      const list = items(modal);
      if (!list.length) return;
      const first = list[0];
      const end = list[list.length - 1];
      const outside = !modal.contains(document.activeElement);
      if (e.shiftKey && (outside || document.activeElement === first)) { e.preventDefault(); end.focus(); }
      else if (!e.shiftKey && (outside || document.activeElement === end)) { e.preventDefault(); first.focus(); }
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('focusin', onFocus);
    document.addEventListener('keydown', onKey);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
}

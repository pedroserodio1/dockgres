import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  'button, [href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

export type UseDialogAccessibilityOptions = {
  open: boolean;
  onClose: () => void;
  /** Quando false, não intercepta Escape (ex.: confirmação em dois passos) */
  closeOnEscape?: boolean;
};

/**
 * Escape fecha o diálogo; Tab faz ciclo entre elementos focáveis dentro do contentRef.
 */
export function useDialogAccessibility(
  contentRef: RefObject<HTMLElement | null>,
  options: UseDialogAccessibilityOptions
) {
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const open = options.open;
  const onClose = options.onClose;
  const closeOnEscape = options.closeOnEscape !== false;

  useEffect(() => {
    if (!open) {
      return;
    }
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const root = contentRef.current;
    if (root) {
      const first = root.querySelector<HTMLElement>(FOCUSABLE);
      window.setTimeout(() => first?.focus(), 0);
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && closeOnEscape) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !root) {
        return;
      }
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => !el.hasAttribute("disabled") && el.tabIndex !== -1 && el.offsetParent !== null
      );
      if (focusables.length === 0) {
        return;
      }
      const firstEl = focusables[0];
      const lastEl = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === firstEl || !root.contains(active)) {
          event.preventDefault();
          lastEl.focus();
        }
      } else if (active === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose, closeOnEscape, contentRef]);
}

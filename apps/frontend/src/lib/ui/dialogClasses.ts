import { cn } from "../cn";

/** Overlay fixo com blur — usar no backdrop clicável */
export function dialogOverlay({ interactive }: { interactive?: boolean } = {}) {
  return cn(
    "fixed inset-0 z-50 flex items-center justify-center bg-[color-mix(in_oklab,var(--color-bg)_52%,black)] p-4 backdrop-blur-[6px]",
    "dock-modal-overlay-animate",
    interactive && "cursor-default"
  );
}

/** Painel do diálogo */
export function dialogPanel({ size = "md" }: { size?: "sm" | "md" | "lg" } = {}) {
  const maxW =
    size === "sm" ? "max-w-md" : size === "lg" ? "max-w-2xl" : "max-w-lg";
  return cn(
    "relative w-full rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] shadow-[var(--shadow-float)] ring-1 ring-[var(--color-border-subtle)]",
    maxW,
    "dock-modal-panel-animate"
  );
}

export function dialogHeaderRow() {
  return "flex shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] px-5 py-4";
}

export function dialogBody({ scroll }: { scroll?: boolean } = {}) {
  return cn("p-5", scroll && "max-h-[70vh] overflow-auto");
}

export function dialogFooterRow() {
  return "flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-[var(--color-border-subtle)] px-5 py-4";
}

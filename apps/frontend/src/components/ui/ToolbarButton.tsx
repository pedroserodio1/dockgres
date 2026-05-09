import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

type ToolbarButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
};

/** Compact control for sidebars, tabs, icon-only actions */
export function ToolbarButton(props: ToolbarButtonProps) {
  const { className, children, ...rest } = props;
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-8 min-w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-2)] px-2 text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)] transition-[background-color,border-color,color] duration-[var(--duration-fast)] ease-[var(--ease-standard)] hover:border-[var(--color-border)] hover:bg-[var(--color-surface-elevated)] hover:text-[var(--color-fg)] active:bg-[var(--color-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/40 disabled:pointer-events-none disabled:opacity-40",
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

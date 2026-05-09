import type { ReactNode } from "react";

type BadgeProps = {
  children: ReactNode;
};

export function Badge(props: BadgeProps) {
  return (
    <span className="rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-2)] px-2 py-0.5 text-xs text-[var(--color-muted-fg)]">
      {props.children}
    </span>
  );
}

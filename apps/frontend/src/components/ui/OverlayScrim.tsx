import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

type Props = {
  children: ReactNode;
  className?: string;
};

/** Fundo de overlay consistente (drawers, páginas fullscreen) */
export function OverlayScrim(props: Props) {
  return (
    <div
      className={cn(
        "fixed inset-0 z-50 bg-[color-mix(in_oklab,var(--color-bg)_55%,black)] backdrop-blur-[2px]",
        props.className
      )}
    >
      {props.children}
    </div>
  );
}

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Desenhado para fugir ao stacking context do layout principal e cobrir o viewport,
 * para o backdrop não cobrir só parte do ecrã e o painel lateral ficar visível por cima do resto.
 */
export function DrawerPortal(props: { children: ReactNode }) {
  if (typeof document === "undefined") {
    return null;
  }
  return createPortal(<>{props.children}</>, document.body);
}

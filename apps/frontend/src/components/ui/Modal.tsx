import type { ReactNode } from "react";
import { useId, useRef } from "react";
import { useDialogAccessibility } from "../../hooks/useDialogAccessibility";
import { dialogBody, dialogFooterRow, dialogHeaderRow, dialogOverlay, dialogPanel } from "../../lib/ui/dialogClasses";
import { cn } from "../../lib/cn";
import { Button } from "./Button";

export type ModalProps = {
  title: string;
  description?: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Rodapé com ações (fixo abaixo do corpo com scroll) */
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** Impede fechar ao clicar no backdrop */
  disableBackdropClose?: boolean;
  hideCloseButton?: boolean;
  /** classes extras no painel */
  panelClassName?: string;
};

export function Modal(props: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useDialogAccessibility(panelRef, {
    open: props.open,
    onClose: props.onClose,
    closeOnEscape: true
  });

  if (!props.open) {
    return null;
  }

  const size = props.size ?? "lg";

  return (
    <div
      className={dialogOverlay()}
      role="presentation"
      onMouseDown={(event) => {
        if (props.disableBackdropClose) return;
        if (event.target === event.currentTarget) {
          props.onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={props.description ? descriptionId : undefined}
        className={cn("flex max-h-[90vh] max-w-full flex-col", dialogPanel({ size }), props.panelClassName)}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className={dialogHeaderRow()}>
          <div className="min-w-0 flex-1 space-y-0.5">
            <h2 id={titleId} className="truncate text-[length:var(--text-body)] font-semibold text-[var(--color-fg)]">
              {props.title}
            </h2>
            {props.description ? (
              <p id={descriptionId} className="text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
                {props.description}
              </p>
            ) : null}
          </div>
          {!props.hideCloseButton ? (
            <Button variant="ghost" size="sm" type="button" onClick={props.onClose}>
              Fechar
            </Button>
          ) : null}
        </div>
        <div className={cn(dialogBody({ scroll: true }), "min-h-0 flex-1")}>{props.children}</div>
        {props.footer ? <div className={dialogFooterRow()}>{props.footer}</div> : null}
      </div>
    </div>
  );
}

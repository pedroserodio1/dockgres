import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";

type Props = {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmModal(props: Props) {
  const destructive = props.variant === "destructive";
  return (
    <Modal
      title={props.title}
      open={props.open}
      onClose={props.onCancel}
      size="sm"
      footer={
        <>
          <Button type="button" variant="outline" onClick={props.onCancel}>
            {props.cancelLabel ?? "Cancelar"}
          </Button>
          <Button type="button" variant={destructive ? "danger" : "primary"} onClick={props.onConfirm}>
            {props.confirmLabel ?? "Confirmar"}
          </Button>
        </>
      }
    >
      <p className="text-[length:var(--text-body)] leading-relaxed text-[var(--color-muted-fg)]">{props.message}</p>
    </Modal>
  );
}

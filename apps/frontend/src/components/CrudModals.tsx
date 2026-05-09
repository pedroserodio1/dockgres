import type { ReactNode } from "react";
import { Modal } from "./ui/Modal";

type BaseModalProps = {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
};

function BaseModal(props: BaseModalProps) {
  return (
    <Modal title={props.title} open={props.open} onClose={props.onClose}>
      {props.children}
    </Modal>
  );
}

export { BaseModal };

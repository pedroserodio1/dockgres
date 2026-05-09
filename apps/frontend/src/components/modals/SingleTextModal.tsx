import { useId, useState } from "react";
import { FormField } from "../forms/FormField";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";

type Props = {
  open: boolean;
  title: string;
  label: string;
  defaultValue: string;
  submitLabel?: string;
  onSubmit: (value: string) => void;
  onCancel: () => void;
};

export function SingleTextModal(props: Props) {
  const fieldId = useId();
  const [value, setValue] = useState(props.defaultValue);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Este campo é obrigatório.");
      return;
    }
    setError(null);
    props.onSubmit(trimmed);
  };

  return (
    <Modal
      title={props.title}
      open={props.open}
      onClose={props.onCancel}
      size="sm"
      hideCloseButton
      footer={
        <>
          <Button type="button" variant="outline" onClick={props.onCancel}>
            Cancelar
          </Button>
          <Button type="submit" form={`${fieldId}-form`} variant="primary">
            {props.submitLabel ?? "Guardar"}
          </Button>
        </>
      }
    >
      <form id={`${fieldId}-form`} onSubmit={handleSubmit}>
        <FormField id={`${fieldId}-input`} label={props.label} error={error}>
          <Input
            id={`${fieldId}-input`}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              if (error) setError(null);
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${fieldId}-input-error` : undefined}
            name="single-text-modal-field"
            autoComplete="off"
            autoFocus
          />
        </FormField>
      </form>
    </Modal>
  );
}

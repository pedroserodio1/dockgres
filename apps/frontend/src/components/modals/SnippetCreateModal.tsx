import { useId, useState } from "react";
import { FormField } from "../forms/FormField";
import { Modal } from "../ui/Modal";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import { Textarea } from "../ui/Textarea";

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: { title: string; body: string; tags: string[] }) => void | Promise<void>;
};

export function SnippetCreateModal(props: Props) {
  const baseId = useId();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tagsRaw, setTagsRaw] = useState("");
  const [bodyError, setBodyError] = useState<string | null>(null);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const t = title.trim() || "Snippet";
    if (!body.trim()) {
      setBodyError("O corpo SQL é obrigatório.");
      return;
    }
    setBodyError(null);
    const tags = tagsRaw
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    void props.onSubmit({ title: t, body, tags });
  };

  const titleId = `${baseId}-title`;
  const bodyId = `${baseId}-body`;
  const tagsId = `${baseId}-tags`;

  return (
    <Modal
      title="Novo snippet"
      description="Guarde um trecho SQL reutilizável com etiquetas opcionais."
      open={props.open}
      onClose={props.onClose}
      size="md"
      hideCloseButton
      footer={
        <>
          <Button type="button" variant="outline" onClick={props.onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={`${baseId}-snippet-form`} variant="primary">
            Salvar snippet
          </Button>
        </>
      }
    >
      <form id={`${baseId}-snippet-form`} className="space-y-4" onSubmit={submit}>
        <FormField id={titleId} label="Título" error={null}>
          <Input
            id={titleId}
            value={title}
            placeholder="Ex.: Listar tabelas"
            onChange={(event) => setTitle(event.target.value)}
          />
        </FormField>
        <FormField id={bodyId} label="Corpo SQL" error={bodyError}>
          <Textarea
            id={bodyId}
            className="min-h-[140px] font-mono text-[13px]"
            value={body}
            placeholder="SELECT ..."
            onChange={(event) => {
              setBody(event.target.value);
              if (bodyError) setBodyError(null);
            }}
            required
          />
        </FormField>
        <FormField id={tagsId} label="Tags (separadas por vírgula)" error={null}>
          <Input
            id={tagsId}
            value={tagsRaw}
            placeholder="ddl, util"
            onChange={(event) => setTagsRaw(event.target.value)}
          />
        </FormField>
      </form>
    </Modal>
  );
}

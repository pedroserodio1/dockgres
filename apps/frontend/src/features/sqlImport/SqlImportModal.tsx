import { useEffect } from "react";
import { SqlFileUploadZone, SqlImportPreview } from "../../components/upload/SqlFileUploadZone";
import { Modal } from "../../components/ui/Modal";
import { Button } from "../../components/ui/Button";
import { useSqlFileImport } from "../../hooks/useSqlFileImport";

type Props = {
  open: boolean;
  onClose: () => void;
  onImport: (sqlText: string, fileName: string) => void;
};

function firstLines(text: string, maxLines: number, maxChars: number): string {
  const lines = text.split(/\r?\n/).slice(0, maxLines);
  let out = lines.join("\n");
  if (out.length > maxChars) {
    out = `${out.slice(0, maxChars)}…`;
  }
  return out;
}

export function SqlImportModal(props: Props) {
  const { pending, loading, error, loadFile, reset } = useSqlFileImport();

  useEffect(() => {
    if (!props.open) {
      reset();
    }
  }, [props.open, reset]);

  const apply = () => {
    if (!pending) return;
    props.onImport(pending.text, pending.fileName);
    props.onClose();
  };

  return (
    <Modal
      title="Importar SQL"
      description="Substitui o conteúdo atual do editor pelo ficheiro escolhido."
      open={props.open}
      onClose={props.onClose}
      size="md"
      footer={
        <>
          <Button type="button" variant="outline" onClick={props.onClose}>
            Cancelar
          </Button>
          <Button type="button" variant="primary" disabled={!pending || loading} onClick={apply}>
            Substituir query
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SqlFileUploadZone disabled={loading} loading={loading} error={error} onFile={(file) => void loadFile(file)} />
        {pending ? (
          <SqlImportPreview
            fileName={pending.fileName}
            byteLength={pending.byteLength}
            lineHint={firstLines(pending.text, 4, 280)}
          />
        ) : null}
      </div>
    </Modal>
  );
}

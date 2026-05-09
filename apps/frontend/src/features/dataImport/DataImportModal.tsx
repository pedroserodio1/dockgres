import { useState } from "react";
import { BaseModal } from "../../components/CrudModals";
import { Button } from "../../components/ui/Button";
import { api } from "../../services/api";
import { parseCsv } from "../../lib/csv/parseCsv";

type Step = "pick" | "preview" | "done";

type Props = {
  open: boolean;
  onClose: () => void;
  schema: string;
  table: string;
  connectionId?: string;
  onImported: (inserted: number) => void;
};

const CHUNK = 200;

export function DataImportModal(props: Props) {
  const [step, setStep] = useState<Step>("pick");
  const [format, setFormat] = useState<"csv" | "json">("csv");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null);
  const [lastInserted, setLastInserted] = useState(0);

  const reset = () => {
    setStep("pick");
    setRows([]);
    setError(null);
    setProgress(null);
    setLastInserted(0);
  };

  const handleClose = () => {
    reset();
    props.onClose();
  };

  const onFile = async (file: File | null) => {
    setError(null);
    if (!file) {
      return;
    }
    const text = await file.text();
    try {
      if (format === "json") {
        const parsed = JSON.parse(text) as unknown;
        if (!Array.isArray(parsed)) {
          setError("JSON deve ser um array de objetos.");
          return;
        }
        setRows(parsed as Record<string, unknown>[]);
      } else {
        const { rows: csvRows } = parseCsv(text);
        setRows(csvRows as Record<string, unknown>[]);
      }
      setStep("preview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao ler arquivo.");
    }
  };

  const runImport = async () => {
    setError(null);
    const totalChunks = Math.ceil(rows.length / CHUNK);
    let insertedTotal = 0;
    for (let c = 0; c < totalChunks; c++) {
      setProgress({ current: c + 1, total: totalChunks });
      const slice = rows.slice(c * CHUNK, (c + 1) * CHUNK);
      const res = await api.importTableChunk({
        schema: props.schema,
        table: props.table,
        connectionId: props.connectionId,
        rows: slice,
        chunkIndex: c,
        chunkTotal: totalChunks,
        rowOffsetBase: c * CHUNK
      });
      if (!res.success) {
        setError(res.error.message);
        setProgress(null);
        return;
      }
      insertedTotal += res.data.inserted;
      if (res.data.errors.length > 0) {
        const first = res.data.errors[0]!;
        setError(
          `Algumas linhas falharam (ex.: linha ${first.rowIndex}: ${first.message}). Inseridas até agora: ${insertedTotal}.`
        );
      }
    }
    setProgress(null);
    setLastInserted(insertedTotal);
    setStep("done");
    props.onImported(insertedTotal);
  };

  const previewSlice = rows.slice(0, 8);

  return (
    <BaseModal
      title={`Importar em ${props.schema}.${props.table}`}
      open={props.open}
      onClose={handleClose}
    >
      {step === "pick" ? (
        <div className="flex flex-col gap-3">
          <label className="flex items-center gap-2 text-[length:var(--text-body)] text-[var(--color-fg)]">
            Formato
            <select
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2 py-1"
              value={format}
              onChange={(e) => setFormat(e.target.value as "csv" | "json")}
            >
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
            </select>
          </label>
          <input
            type="file"
            accept={format === "csv" ? ".csv,text/csv" : ".json,application/json"}
            onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
          />
          {error ? <p className="text-sm text-red-500">{error}</p> : null}
        </div>
      ) : null}

      {step === "preview" ? (
        <div className="flex flex-col gap-3">
          <p className="text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
            {rows.length} linha(s). Primeiras colunas:
          </p>
          <div className="max-h-48 overflow-auto rounded-md border border-[var(--color-border-subtle)]">
            <table className="w-full text-left text-[13px]">
              <tbody>
                {previewSlice.map((r, i) => (
                  <tr key={i} className="border-b border-[var(--color-border-subtle)]">
                    <td className="px-2 py-1 font-mono text-[var(--color-muted-fg)]">{i + 1}</td>
                    <td className="px-2 py-1 font-mono">{JSON.stringify(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {progress ? (
            <p className="text-sm text-[var(--color-muted-fg)]">
              Chunk {progress.current}/{progress.total}…
            </p>
          ) : null}
          {error ? <p className="text-sm text-amber-600">{error}</p> : null}
          <div className="flex gap-2">
            <Button variant="secondary" type="button" onClick={() => setStep("pick")}>
              Voltar
            </Button>
            <Button variant="primary" type="button" disabled={rows.length === 0} onClick={() => void runImport()}>
              Importar
            </Button>
          </div>
        </div>
      ) : null}

      {step === "done" ? (
        <div>
          <p className="text-[var(--color-fg)]">Concluído. Linhas inseridas (confirmadas): {lastInserted}.</p>
          <Button className="mt-4" variant="primary" type="button" onClick={handleClose}>
            Fechar
          </Button>
        </div>
      ) : null}
    </BaseModal>
  );
}

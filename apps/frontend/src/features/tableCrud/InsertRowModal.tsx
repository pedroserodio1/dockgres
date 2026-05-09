import type { Dispatch, SetStateAction } from "react";
import { useState } from "react";
import type { MetadataColumn } from "../../services/api";
import { BaseModal } from "../../components/CrudModals";
import { Button } from "../../components/ui/Button";
import { Textarea } from "../../components/ui/Textarea";

type InsertRowModalProps = {
  open: boolean;
  onClose: () => void;
  schema: string;
  table: string;
  insertValuesJson: string;
  setInsertValuesJson: Dispatch<SetStateAction<string>>;
  onSubmit: () => void | Promise<void>;
  /** Abre o fluxo de import CSV/JSON para a mesma tabela */
  onOpenDataImport?: () => void;
  columns?: MetadataColumn[];
};

export function InsertRowModal(props: InsertRowModalProps) {
  const { open, onClose, schema, table, insertValuesJson, setInsertValuesJson, onSubmit, columns } = props;
  const [mode, setMode] = useState<"form" | "json">("form");

  const formActive = mode === "form" && columns && columns.length > 0;

  const updateField = (name: string, value: string) => {
    try {
      const parsed = JSON.parse(insertValuesJson || "{}") as Record<string, unknown>;
      parsed[name] = value === "" ? null : value;
      setInsertValuesJson(JSON.stringify(parsed, null, 2));
    } catch {
      setInsertValuesJson(JSON.stringify({ [name]: value }, null, 2));
    }
  };

  const getFieldValue = (name: string): string => {
    try {
      const parsed = JSON.parse(insertValuesJson || "{}") as Record<string, unknown>;
      const v = parsed[name];
      if (v === null || v === undefined) {
        return "";
      }
      return typeof v === "object" ? JSON.stringify(v) : String(v);
    } catch {
      return "";
    }
  };

  return (
    <BaseModal title={`Insert em ${schema}.${table}`} open={open} onClose={onClose}>
      {columns && columns.length > 0 ? (
        <div className="mb-3 flex gap-2">
          <Button
            size="sm"
            variant={mode === "form" ? "primary" : "secondary"}
            type="button"
            onClick={() => setMode("form")}
          >
            Formulário
          </Button>
          <Button
            size="sm"
            variant={mode === "json" ? "primary" : "secondary"}
            type="button"
            onClick={() => setMode("json")}
          >
            JSON
          </Button>
        </div>
      ) : null}

      {formActive ? (
        <div className="flex max-h-[min(360px,50vh)] flex-col gap-3 overflow-y-auto pr-1">
          {columns!.map((col) => (
            <label key={col.columnName} className="flex flex-col gap-1 text-[length:var(--text-label)]">
              <span className="text-[var(--color-muted-fg)]">
                {col.columnName}{" "}
                <span className="font-normal opacity-80">
                  ({col.dataType}
                  {col.isNullable ? ", nullable" : ""})
                </span>
              </span>
              <input
                className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 font-mono text-[13px] text-[var(--color-fg)]"
                value={getFieldValue(col.columnName)}
                onChange={(e) => updateField(col.columnName, e.target.value)}
              />
            </label>
          ))}
        </div>
      ) : (
        <Textarea className="h-48" value={insertValuesJson} onChange={(e) => setInsertValuesJson(e.target.value)} />
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="primary" type="button" onClick={() => void onSubmit()}>
          Executar insert
        </Button>
        {props.onOpenDataImport ? (
          <Button
            variant="secondary"
            type="button"
            title="Importar ficheiro CSV ou JSON para esta tabela"
            onClick={() => props.onOpenDataImport?.()}
          >
            Importar dados (CSV/JSON)
          </Button>
        ) : null}
      </div>
    </BaseModal>
  );
}

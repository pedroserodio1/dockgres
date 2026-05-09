import { useCallback, useEffect, useMemo, useState } from "react";
import type { MetadataTableFull, QueryResult } from "../services/api";
import { api } from "../services/api";
import { cn } from "../lib/cn";
import { gridCellValuesDiffer, prepareGridCellForUpdate } from "../lib/gridCellParse";
import { GridEditCell } from "./GridEditCell";
import { appendPostgresStringLiteralHint } from "../lib/apiErrorUi";
import { resolveResultColumnKey } from "../lib/resolveResultColumnKey";
import {
  findMetaColumnForResultColumn,
  isGridColumnReadOnly,
  primaryKeyColumnNames
} from "../features/tableCrud/tableMetadata";
import { isHiddenResultColumn } from "../lib/gridDisplayColumns";
import { ResultsStatus } from "./results/ResultsStatus";
import { Button } from "./ui/Button";
import { ToolbarButton } from "./ui/ToolbarButton";

/** Colunas físicas do Postgres — não são SET em UPDATE; ctid pode ir no WHERE. */
const SYSTEM_PHYSICAL_COLS = new Set([
  "ctid",
  "xmin",
  "xmax",
  "cmin",
  "cmax",
  "tableoid",
  "oid"
]);

const PAGE_SIZES = [25, 50, 100, 200, 500] as const;

export type GridEditContext = {
  schema: string;
  table: string;
  meta: MetadataTableFull;
  connectionId?: string;
};

type Props = {
  result: QueryResult | null;
  statusMessage: string;
  isPaged: boolean;
  page: number;
  pageSize: number;
  sortColumn: string;
  sortDirection: "asc" | "desc";
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSortApply: (column: string, direction: "asc" | "desc") => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  gridEditContext?: GridEditContext | null;
  onGridStatusMessage?: (message: string) => void;
  onRefreshGridResults?: () => Promise<void>;
};

export function ResultsGrid(props: Props) {
  const cols = props.result?.columns.length ? props.result.columns : ["column", "value"];
  const displayCols = useMemo(() => cols.filter((c) => !isHiddenResultColumn(c)), [cols]);

  const sortSelectColumn =
    displayCols.includes(props.sortColumn) && props.sortColumn.length > 0
      ? props.sortColumn
      : displayCols[0] ?? "";

  const rowCountOnServer = props.result?.rowCount ?? 0;
  const total = props.result?.total;
  const isPaged = props.isPaged && props.result?.page != null;

  const [draftRows, setDraftRows] = useState<Record<string, unknown>[]>([]);
  const [baselineRows, setBaselineRows] = useState<Record<string, unknown>[]>([]);
  const [isSavingGrid, setIsSavingGrid] = useState(false);

  const ctx = props.gridEditContext;
  const resultCols = props.result?.columns ?? [];

  const pkMetaNames = useMemo(() => (ctx?.meta ? primaryKeyColumnNames(ctx.meta) : []), [ctx?.meta]);

  const pkResultKeys = useMemo(() => {
    if (!ctx?.meta || resultCols.length === 0) {
      return [] as string[];
    }
    const keys: string[] = [];
    for (const name of pkMetaNames) {
      const k = resolveResultColumnKey(resultCols, name);
      if (k) {
        keys.push(k);
      }
    }
    return keys;
  }, [ctx?.meta, pkMetaNames, resultCols]);

  const ctidResultKey = useMemo(
    () => resolveResultColumnKey(resultCols, "ctid"),
    [resultCols]
  );

  const usePkWhere =
    pkMetaNames.length > 0 && pkResultKeys.length === pkMetaNames.length;

  const hasWhereStrategy = usePkWhere || Boolean(ctidResultKey);

  /** Todas as colunas do resultado que existem na metadata e aceitam UPDATE (não PK / identity / generated). */
  const editableColumnKeys = useMemo(() => {
    if (!ctx?.meta || resultCols.length === 0) {
      return [] as string[];
    }
    const out: string[] = [];
    for (const colKey of resultCols) {
      if (SYSTEM_PHYSICAL_COLS.has(colKey.toLowerCase())) {
        continue;
      }
      const meta = findMetaColumnForResultColumn(ctx.meta.columns, colKey);
      if (!meta || isGridColumnReadOnly(meta)) {
        continue;
      }
      out.push(colKey);
    }
    return out;
  }, [ctx?.meta, resultCols]);

  const canGridEdit =
    Boolean(ctx) &&
    Boolean(props.result?.rows?.length) &&
    hasWhereStrategy &&
    editableColumnKeys.length > 0;

  useEffect(() => {
    if (!props.result?.rows) {
      setDraftRows([]);
      setBaselineRows([]);
      return;
    }
    const mapped = props.result.rows.map((r) => ({ ...r }));
    setDraftRows(mapped);
    setBaselineRows(props.result.rows.map((r) => ({ ...r })));
  }, [props.result, ctx?.schema, ctx?.table]);

  const dirtyRowIndices = useMemo(() => {
    const out: number[] = [];
    if (!canGridEdit) {
      return out;
    }
    for (let i = 0; i < draftRows.length; i++) {
      let dirty = false;
      for (const col of editableColumnKeys) {
        if (gridCellValuesDiffer(baselineRows[i]?.[col], draftRows[i]?.[col])) {
          dirty = true;
          break;
        }
      }
      if (dirty) {
        out.push(i);
      }
    }
    return out;
  }, [baselineRows, draftRows, editableColumnKeys, canGridEdit]);

  const gridHint = useMemo(() => {
    if (!ctx || !props.result?.rows?.length) {
      return null;
    }
    if (!hasWhereStrategy) {
      if (pkMetaNames.length > 0) {
        return "Para gravar: inclua todas as colunas da PK no SELECT, ou use o atalho na árvore (traz ctid oculto na grelha).";
      }
      return "Tabela sem PK na metadata: use o atalho na árvore (SELECT com ctid, oculto na grelha) ou adicione ctid ao SELECT.";
    }
    if (editableColumnKeys.length === 0) {
      return "Nenhuma coluna editável no resultado (só PK/identity/generated ou colunas sem metadata).";
    }
    return null;
  }, [
    ctx,
    props.result?.rows?.length,
    hasWhereStrategy,
    pkMetaNames.length,
    editableColumnKeys.length
  ]);

  const setCellDraft = useCallback(
    (rowIdx: number, column: string, value: unknown) => {
      setDraftRows((prev) => {
        const rows = props.result?.rows;
        if (!rows?.[rowIdx]) {
          return prev;
        }
        const nextBase =
          prev.length === rows.length ? prev.map((r) => ({ ...r })) : rows.map((r) => ({ ...r }));
        nextBase[rowIdx] = { ...nextBase[rowIdx], [column]: value };
        return nextBase;
      });
    },
    [props.result?.rows]
  );

  const onGridStatusMessage = props.onGridStatusMessage;
  const onRefreshGridResults = props.onRefreshGridResults;

  const handleApplyGridChanges = useCallback(async () => {
    if (!ctx || !canGridEdit || dirtyRowIndices.length === 0) {
      return;
    }
    setIsSavingGrid(true);
    try {
      for (const rowIdx of dirtyRowIndices) {
        const where: Record<string, unknown> = {};
        if (usePkWhere) {
          for (const pkName of pkMetaNames) {
            const resultKey = resolveResultColumnKey(resultCols, pkName);
            if (!resultKey) {
              onGridStatusMessage?.(`Coluna PK ${pkName} não encontrada no resultado.`);
              setIsSavingGrid(false);
              return;
            }
            where[pkName] = draftRows[rowIdx][resultKey];
          }
        } else if (ctidResultKey) {
          where.ctid = draftRows[rowIdx][ctidResultKey];
        } else {
          onGridStatusMessage?.("Não foi possível montar o filtro da linha (PK ou ctid).");
          setIsSavingGrid(false);
          return;
        }
        const values: Record<string, unknown> = {};
        for (const colKey of editableColumnKeys) {
          if (!gridCellValuesDiffer(baselineRows[rowIdx]?.[colKey], draftRows[rowIdx]?.[colKey])) {
            continue;
          }
          const meta = findMetaColumnForResultColumn(ctx.meta.columns, colKey);
          if (!meta) {
            onGridStatusMessage?.(`Coluna ${colKey} sem metadata — ignorada.`);
            continue;
          }
          const parsed = prepareGridCellForUpdate(draftRows[rowIdx][colKey], meta);
          if (parsed.ok === false) {
            onGridStatusMessage?.(parsed.message);
            setIsSavingGrid(false);
            return;
          }
          values[meta.columnName] = parsed.value;
        }
        if (Object.keys(values).length === 0) {
          continue;
        }
        const response = await api.updateRow({
          schema: ctx.schema,
          table: ctx.table,
          connectionId: ctx.connectionId,
          where,
          values
        });
        if (!response.success) {
          const msg =
            response.error.code === "SQL_ERROR"
              ? appendPostgresStringLiteralHint(response.error.message)
              : response.error.message;
          onGridStatusMessage?.(`Erro ao gravar linha ${rowIdx + 1}: ${msg}`);
          setIsSavingGrid(false);
          return;
        }
      }
      onGridStatusMessage?.(`${dirtyRowIndices.length} linha(s) atualizada(s).`);
      await onRefreshGridResults?.();
    } finally {
      setIsSavingGrid(false);
    }
  }, [
    ctx,
    canGridEdit,
    dirtyRowIndices,
    pkMetaNames,
    usePkWhere,
    ctidResultKey,
    editableColumnKeys,
    draftRows,
    baselineRows,
    resultCols,
    onGridStatusMessage,
    onRefreshGridResults
  ]);

  const rangeStart =
    isPaged && props.result!.rows.length > 0 ? (props.page - 1) * props.pageSize + 1 : 0;
  const rangeEnd =
    isPaged && props.result!.rows.length > 0
      ? (props.page - 1) * props.pageSize + props.result!.rows.length
      : 0;

  const totalPages =
    isPaged && typeof total === "number" && total > 0 ? Math.max(1, Math.ceil(total / props.pageSize)) : null;

  const statusMetrics =
    props.result != null ? (
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="tabular-nums text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
          {isPaged ? (
            props.result.rows.length > 0 ? (
              <>
                <span className="font-medium text-[var(--color-fg)]">
                  {rangeStart}-{rangeEnd}
                </span>
                {typeof total === "number" ? (
                  <> de {total} linhas</>
                ) : (
                  <> linhas (total omitido)</>
                )}
              </>
            ) : (
              <>Página vazia · {typeof total === "number" ? `${total} no conjunto` : "total omitido"}</>
            )
          ) : (
            <>
              <span className="font-medium text-[var(--color-fg)]">{rowCountOnServer}</span> linhas
            </>
          )}
        </span>
        <span className="shrink-0 tabular-nums text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
          {props.result.durationMs} ms
        </span>
      </div>
    ) : (
      <span className="text-[length:var(--text-label)] text-[var(--color-muted-fg)]">—</span>
    );

  return (
    <section className="grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-[var(--color-bg)]">
      <div className="min-h-0 shrink-0">
        <header className="flex shrink-0 flex-wrap items-end justify-between gap-3 border-b border-[var(--color-border-subtle)] px-5 py-3">
          <div>
            <h2 className="text-[length:var(--text-body)] font-semibold tracking-tight text-[var(--color-fg)]">Results</h2>
            {props.result?.command ? (
              <p className="mt-1 font-[family-name:var(--dock-font-mono)] text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
                {props.result.command}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {ctx && props.result?.rows && props.result.rows.length > 0 ? (
              <>
                <ToolbarButton
                  type="button"
                  aria-label={isSavingGrid ? "A gravar alterações…" : "Salvar alterações na grelha"}
                  title={isSavingGrid ? "A gravar…" : "Salvar alterações"}
                  disabled={!canGridEdit || dirtyRowIndices.length === 0 || isSavingGrid}
                  className="min-h-9 min-w-9"
                  onClick={() => void handleApplyGridChanges()}
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                    <path d="M19 21H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4l2-2h8a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2z" />
                    <polyline points="17 21 17 13 7 13 7 21" />
                    <polyline points="7 3 7 8 15 8" />
                  </svg>
                </ToolbarButton>
                {dirtyRowIndices.length > 0 ? (
                  <span className="text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
                    {dirtyRowIndices.length} linha(s) alterada(s)
                  </span>
                ) : null}
              </>
            ) : null}
            <ToolbarButton
              type="button"
              aria-label="Exportar resultados para CSV"
              title="Exportar CSV"
              className="min-h-9 min-w-9"
              onClick={props.onExportCsv}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <path d="M8 13h2" />
                <path d="M8 17h6" />
                <path d="M12 13v6" />
              </svg>
            </ToolbarButton>
            <ToolbarButton
              type="button"
              aria-label="Exportar resultados para JSON"
              title="Exportar JSON"
              className="min-h-9 min-w-9"
              onClick={props.onExportJson}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
                <path d="M8 9l-4 4 4 4" />
                <path d="M16 7l4 4-4 4" />
                <path d="M14 5l-4 14" />
              </svg>
            </ToolbarButton>
          </div>
        </header>

        {gridHint ? (
          <p className="border-b border-[var(--color-border-subtle)] px-5 py-2 text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
            {gridHint}
          </p>
        ) : null}

        {isPaged && displayCols.length > 0 ? (
          <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[var(--color-border-subtle)] px-5 py-2 text-[length:var(--text-label)]">
            <label className="flex items-center gap-2">
              Ordenar por
              <select
                className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2 py-1 text-[var(--color-fg)]"
                value={sortSelectColumn}
                onChange={(e) => props.onSortApply(e.target.value, props.sortDirection)}
              >
                {displayCols.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <select
              className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2 py-1 text-[var(--color-fg)]"
              value={props.sortDirection}
              onChange={(e) =>
                props.onSortApply(sortSelectColumn || displayCols[0]!, e.target.value as "asc" | "desc")
              }
            >
              <option value="asc">Asc</option>
              <option value="desc">Desc</option>
            </select>
            <label className="flex items-center gap-2">
              Por página
              <select
                className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2 py-1 text-[var(--color-fg)]"
                value={props.pageSize}
                onChange={(e) => props.onPageSizeChange(Number(e.target.value))}
              >
                {PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                type="button"
                disabled={props.page <= 1}
                onClick={() => props.onPageChange(props.page - 1)}
              >
                Anterior
              </Button>
              <span className="tabular-nums text-[var(--color-muted-fg)]">
                Página {props.page}
                {totalPages != null ? ` / ${totalPages}` : ""}
              </span>
              <Button
                variant="secondary"
                size="sm"
                type="button"
                disabled={totalPages != null ? props.page >= totalPages : props.result!.rows.length < props.pageSize}
                onClick={() => props.onPageChange(props.page + 1)}
              >
                Próxima
              </Button>
            </div>
          </div>
        ) : null}

        <ResultsStatus message={props.statusMessage} />
      </div>

      <div className="flex min-h-0 min-w-0 flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-auto px-5 pb-2 pt-1">
          <div className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-soft)]">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-[length:var(--text-body)]">
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] text-left shadow-[0_1px_0_0_var(--color-border-subtle)]">
                    {displayCols.map((column) => (
                      <th
                        key={column}
                        className="whitespace-nowrap px-4 py-3 font-sans text-[length:var(--text-label)] font-semibold uppercase tracking-wide text-[var(--color-muted-fg)]"
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {props.result?.rows.length ? (
                    props.result.rows.map((row, index) => (
                      <tr
                        key={index}
                        className={cn(
                          "border-b border-[var(--color-border-subtle)] transition-colors duration-[var(--duration-fast)] last:border-b-0",
                          "hover:bg-[var(--color-accent-muted)]",
                          index % 2 === 0 ? "bg-[var(--color-surface)]" : "bg-[var(--color-surface-2)]/55"
                        )}
                      >
                        {displayCols.map((column) => {
                          const meta = ctx?.meta
                            ? findMetaColumnForResultColumn(ctx.meta.columns, column)
                            : undefined;
                          const editable =
                            canGridEdit &&
                            meta != null &&
                            !SYSTEM_PHYSICAL_COLS.has(column.toLowerCase()) &&
                            !isGridColumnReadOnly(meta);
                          const dr = index < draftRows.length ? draftRows[index] : undefined;
                          const cellVal =
                            dr != null ? dr[column] : row[column];
                          return (
                            <td
                              key={`${index}-${column}`}
                              className="max-w-[min(480px,40vw)] px-4 py-2.5 align-top font-[family-name:var(--font-result-cell)] text-[13px] leading-snug text-[var(--color-fg)]"
                            >
                              {editable && meta ? (
                                <GridEditCell
                                  meta={meta}
                                  value={cellVal}
                                  onChange={(next) => setCellDraft(index, column, next)}
                                  aria-label={`Editar ${column}`}
                                />
                              ) : (
                                <span className="block truncate">
                                  {String(cellVal ?? "null")}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  ) : (
                    <tr className="border-t border-[var(--color-border-subtle)] text-[var(--color-muted-fg)]">
                      <td className="px-4 py-6 font-sans" colSpan={Math.max(displayCols.length, 2)}>
                        Sem linhas para exibir.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <footer
          className="flex shrink-0 items-center gap-3 border-t border-[var(--color-border-subtle)] bg-[var(--color-bg)] px-5 py-2"
          aria-label="Estado do resultado"
        >
          {statusMetrics}
        </footer>
      </div>
    </section>
  );
}

import { useCallback, useEffect, useMemo, useState } from "react";
import type {
  MetadataEnumType,
  MetadataForeignKey,
  MetadataIndex,
  MetadataSchemaFull,
  MetadataTableFull
} from "../../services/api";
import { api } from "../../services/api";
import { cn } from "../../lib/cn";
import { ToolbarButton } from "../ui/ToolbarButton";

type SelectedTable = { schema: string; table: string } | null;

type ContextTarget =
  | { kind: "table"; schema: string; name: string }
  | { kind: "view"; schema: string; name: string };

type Props = {
  metadataTree: MetadataSchemaFull[];
  expandedSchemas: Record<string, boolean>;
  expandedTables: Record<string, boolean>;
  selectedTable?: SelectedTable;
  selectedConnectionId?: string;
  defaultRowLimit: number;
  onToggleSchema: (schema: string) => void;
  onToggleTable: (schema: string, table: string) => void;
  onSelectFromTable: (schema: string, table: string) => void;
  onInsert: (schema: string, table: string) => void;
  onOpenCreateTable: () => void;
  /** Insere SQL na posição do cursor no editor */
  onInsertSql: (sql: string) => void;
};

function fkColumnSet(table: MetadataTableFull): Set<string> {
  const s = new Set<string>();
  for (const fk of table.foreignKeys) {
    for (const c of fk.columnNames) {
      s.add(c);
    }
  }
  return s;
}

function IconDatabase(props: { className?: string }) {
  return (
    <svg className={props.className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
      <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
    </svg>
  );
}

function IconTable(props: { className?: string }) {
  return (
    <svg className={props.className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M9 21V9" />
    </svg>
  );
}

function IconFolder(props: { className?: string }) {
  return (
    <svg className={props.className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

function IconKeyPk(props: { className?: string }) {
  return (
    <svg
      className={cn("text-[#c9a227]", props.className)}
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M7 14a5 5 0 0 1 .05-.68 3 3 0 1 1 3.63-3.63A5 5 0 1 1 7 14Zm10.94 4.94L17.5 18.5l-2.12-2.12a2 2 0 0 1-.58-1.41V13h-1.5a2 2 0 0 0-2 2v2.5h2.12a2 2 0 0 0 1.41-.59l2.39-2.39a1 1 0 0 1 1.42 0l1.06 1.06a1 1 0 0 1 0 1.42Z" />
    </svg>
  );
}

function IconKeyFk(props: { className?: string }) {
  return (
    <svg className={cn("text-[#94a3b8]", props.className)} width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M7 14a5 5 0 0 1 .05-.68 3 3 0 1 1 3.63-3.63A5 5 0 1 1 7 14Zm10.94 4.94L17.5 18.5l-2.12-2.12a2 2 0 0 1-.58-1.41V13h-1.5a2 2 0 0 0-2 2v2.5h2.12a2 2 0 0 0 1.41-.59l2.39-2.39a1 1 0 0 1 1.42 0l1.06 1.06a1 1 0 0 1 0 1.42Z" />
    </svg>
  );
}

function IconPlaySql(props: { className?: string }) {
  return (
    <svg className={props.className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <polygon points="5 3 19 12 5 21 5 3" />
    </svg>
  );
}

function IconPlus(props: { className?: string }) {
  return (
    <svg className={props.className} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function IndexBadges({ ix }: { ix: MetadataIndex }) {
  return (
    <span className="ml-1.5 inline-flex flex-wrap items-center gap-1 align-middle">
      {ix.primary ? (
        <span className="rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wide bg-amber-500/20 text-amber-700 dark:text-amber-300">
          PK
        </span>
      ) : null}
      {ix.unique ? (
        <span className="rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wide bg-sky-500/18 text-sky-800 dark:text-sky-300">
          UNIQUE
        </span>
      ) : null}
    </span>
  );
}

function ConstraintTypeBadge({ type }: { type: string }) {
  const t = type.toUpperCase();
  let cls =
    "rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wide bg-[var(--color-surface-2)] text-[var(--color-muted-fg)]";
  if (t.includes("PRIMARY")) {
    cls =
      "rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wide bg-amber-500/20 text-amber-800 dark:text-amber-300";
  } else if (t.includes("UNIQUE")) {
    cls =
      "rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wide bg-sky-500/18 text-sky-800 dark:text-sky-300";
  } else if (t.includes("FOREIGN") || t.includes("FKEY")) {
    cls =
      "rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wide bg-[var(--color-accent-muted)] text-[var(--color-primary)]";
  } else if (t.includes("CHECK")) {
    cls =
      "rounded px-1 py-px text-[9px] font-semibold uppercase tracking-wide bg-emerald-500/15 text-emerald-800 dark:text-emerald-300";
  }
  const short = t.replace(/_/g, " ").slice(0, 18);
  return <span className={cls}>{short}</span>;
}

export function SchemaTree(props: Props) {
  const [folderOpen, setFolderOpen] = useState<Record<string, boolean>>({});
  const [detailOpen, setDetailOpen] = useState<Record<string, boolean>>({});
  const [menu, setMenu] = useState<{ x: number; y: number; target: ContextTarget } | null>(null);

  const toggleFolder = useCallback((key: string, defaultOpen = true) => {
    setFolderOpen((prev) => ({ ...prev, [key]: !(prev[key] ?? defaultOpen) }));
  }, []);

  const toggleDetail = useCallback((key: string) => {
    setDetailOpen((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  const applyTemplate = useCallback(
    async (target: ContextTarget, field: "select" | "insert" | "update" | "delete") => {
      const res = await api.sqlTemplates({
        schema: target.schema,
        objectName: target.name,
        kind: target.kind,
        connectionId: props.selectedConnectionId,
        limit: props.defaultRowLimit
      });
      if (!res.success) {
        return;
      }
      const sql = res.data[field];
      if (sql) {
        props.onInsertSql(sql);
      }
      setMenu(null);
    },
    [props.defaultRowLimit, props.onInsertSql, props.selectedConnectionId]
  );

  const onCtxMenu = useCallback((e: React.MouseEvent, target: ContextTarget) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY, target });
  }, []);

  const menuItems = useMemo(() => {
    if (!menu) return [];
    const t = menu.target;
    const base = [
      { label: "SELECT", fn: () => void applyTemplate(t, "select") },
      { label: "INSERT", fn: () => void applyTemplate(t, "insert"), hide: t.kind === "view" },
      { label: "UPDATE", fn: () => void applyTemplate(t, "update"), hide: t.kind === "view" },
      { label: "DELETE", fn: () => void applyTemplate(t, "delete"), hide: t.kind === "view" }
    ];
    return base.filter((x) => !x.hide);
  }, [menu, applyTemplate]);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[length:var(--text-label)] font-semibold uppercase tracking-[0.08em] text-[var(--color-muted-fg)]">
          Schema
        </h2>
        <ToolbarButton title="Criar tabela" className="px-2.5 text-xs font-medium" onClick={props.onOpenCreateTable}>
          +
        </ToolbarButton>
      </div>
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg)]/80 p-2 shadow-[var(--shadow-soft)]">
        {props.metadataTree.length === 0 ? (
          <p className="px-2 py-4 text-center text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
            Nenhum schema listado. Escolha uma conexão ou recarregue a árvore.
          </p>
        ) : (
          props.metadataTree.map((schema) => {
          const fkTables = `${schema.schemaName}::tables`;
          const fkViews = `${schema.schemaName}::views`;
          const fkEnums = `${schema.schemaName}::enums`;
          const fkFns = `${schema.schemaName}::functions`;
          const openTables = folderOpen[fkTables] ?? true;
          const openViews = folderOpen[fkViews] ?? false;
          const openEnums = folderOpen[fkEnums] ?? false;
          const openFns = folderOpen[fkFns] ?? false;
          const views = schema.views ?? [];
          const enums = schema.enums ?? [];
          const functions = schema.functions ?? [];

          return (
            <div
              key={schema.schemaName}
              className="border-b border-[var(--color-border-subtle)] py-1 last:border-b-0 last:pb-0"
            >
              <button
                type="button"
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-2 py-2 text-left text-sm font-medium text-[var(--color-fg)] transition-colors duration-[var(--duration-fast)] hover:bg-[var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/45",
                  props.expandedSchemas[schema.schemaName] && "bg-[var(--color-surface-2)]/60"
                )}
                onClick={() => props.onToggleSchema(schema.schemaName)}
              >
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <IconDatabase className="shrink-0 text-[var(--color-muted-fg)]" />
                  <span className="truncate">{schema.schemaName}</span>
                </span>
                <span className="shrink-0 text-[length:var(--text-label)] text-[var(--color-muted-fg)] tabular-nums">
                  {props.expandedSchemas[schema.schemaName] ? "▾" : "▸"}
                </span>
              </button>

              {props.expandedSchemas[schema.schemaName] && (
                <div className="tree-guide ml-2 mt-1 space-y-2 border-l border-[var(--color-border-subtle)]/90 pl-4">
                  <div>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-2 py-1.5 text-left text-[length:var(--text-label)] font-semibold uppercase tracking-wide text-[var(--color-muted-fg)] hover:bg-[var(--color-surface-2)]"
                      onClick={() => toggleFolder(fkTables, true)}
                    >
                      <span className="flex items-center gap-2">
                        <IconFolder className="opacity-70" />
                        Tabelas
                        <span className="tabular-nums font-normal normal-case text-[var(--color-muted-fg)]">
                          ({schema.tables.length})
                        </span>
                      </span>
                      <span>{openTables ? "▾" : "▸"}</span>
                    </button>
                    {openTables && (
                      <div className="tree-guide ml-1 mt-1 space-y-1 border-l border-[var(--color-border-subtle)]/80 pl-4">
                        {schema.tables.length === 0 ? (
                          <p className="py-1 text-[length:var(--text-label)] italic text-[var(--color-muted-fg)]">
                            Nenhuma tabela neste schema.
                          </p>
                        ) : null}
                        {schema.tables.map((table) => {
                          const key = `${schema.schemaName}.${table.tableName}`;
                          const isSelected =
                            props.selectedTable?.schema === schema.schemaName &&
                            props.selectedTable?.table === table.tableName;
                          const dkIdx = `${key}::indexes`;
                          const dkCons = `${key}::constraints`;
                          const dkFk = `${key}::foreignKeys`;
                          const dkTrg = `${key}::triggers`;
                          const fkCols = fkColumnSet(table);

                          return (
                            <div key={key} className="py-0.5">
                              <div className="group/table relative flex items-center gap-1">
                                <button
                                  type="button"
                                  className={cn(
                                    "flex min-w-0 flex-1 items-center gap-2 truncate rounded-[var(--radius-md)] px-2 py-1.5 text-left text-[length:var(--text-body)] text-[var(--color-fg)] transition-colors duration-[var(--duration-fast)] hover:bg-[var(--color-surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/45",
                                    isSelected &&
                                      "bg-[var(--color-accent-muted)] font-medium text-[var(--color-fg)] ring-1 ring-[var(--color-primary)]/25"
                                  )}
                                  onClick={() => props.onToggleTable(schema.schemaName, table.tableName)}
                                  onContextMenu={(e) =>
                                    onCtxMenu(e, { kind: "table", schema: schema.schemaName, name: table.tableName })
                                  }
                                >
                                  <IconTable className="shrink-0 text-[var(--color-muted-fg)]" />
                                  <span className="truncate">{table.tableName}</span>
                                </button>
                                <div
                                  className={cn(
                                    "flex shrink-0 items-center gap-0.5 pr-1 transition-opacity duration-[var(--duration-fast)]",
                                    "opacity-0 pointer-events-none group-hover/table:pointer-events-auto group-hover/table:opacity-100",
                                    "group-focus-within/table:pointer-events-auto group-focus-within/table:opacity-100"
                                  )}
                                >
                                  <ToolbarButton
                                    title="SELECT *"
                                    aria-label="Gerar SELECT"
                                    className="min-h-7 min-w-7 px-0 py-0"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      props.onSelectFromTable(schema.schemaName, table.tableName);
                                    }}
                                  >
                                    <IconPlaySql />
                                  </ToolbarButton>
                                  <ToolbarButton
                                    title="Insert"
                                    aria-label="Insert"
                                    className="min-h-7 min-w-7 px-0 py-0"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      props.onInsert(schema.schemaName, table.tableName);
                                    }}
                                  >
                                    <IconPlus />
                                  </ToolbarButton>
                                </div>
                              </div>

                              {props.expandedTables[key] && (
                                <div className="tree-guide ml-2 mt-2 space-y-3 border-l border-[var(--color-border-subtle)]/70 pl-4 text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
                                  <ul className="space-y-1.5">
                                    {table.columns.map((column) => (
                                      <li key={column.columnName} className="flex items-start gap-1.5 leading-snug">
                                        <span className="mt-0.5 inline-flex w-3 shrink-0 justify-center">
                                          {column.isPrimaryKey ? (
                                            <IconKeyPk />
                                          ) : fkCols.has(column.columnName) ? (
                                            <IconKeyFk />
                                          ) : null}
                                        </span>
                                        <span className="min-w-0 font-mono text-[var(--color-fg)]">{column.columnName}</span>
                                        <span className="text-[10px] leading-tight text-[var(--color-muted-fg)] opacity-90">
                                          ({column.dataType})
                                        </span>
                                      </li>
                                    ))}
                                  </ul>

                                  {table.indexes.length > 0 && (
                                    <div>
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 py-0.5 text-left font-medium text-[var(--color-fg)] hover:underline"
                                        onClick={() => toggleDetail(dkIdx)}
                                      >
                                        <IconFolder className="opacity-70" />
                                        <span>
                                          Indexes ({table.indexes.length})
                                        </span>
                                        <span className="ml-auto">{detailOpen[dkIdx] ? "▾" : "▸"}</span>
                                      </button>
                                      {detailOpen[dkIdx] && (
                                        <ul className="tree-guide ml-2 mt-1 space-y-1.5 border-l border-[var(--color-border-subtle)]/60 pl-3">
                                          {table.indexes.map((ix) => (
                                            <li key={ix.indexName} className="font-mono text-[11px] leading-snug text-[var(--color-fg)]">
                                              <span>{ix.indexName}</span>
                                              <IndexBadges ix={ix} />
                                              {ix.columnNames.length ? (
                                                <span className="text-[var(--color-muted-fg)]">
                                                  {" "}
                                                  ({ix.columnNames.join(", ")})
                                                </span>
                                              ) : null}
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                  )}

                                  {table.constraints.length > 0 && (
                                    <div>
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 py-0.5 text-left font-medium text-[var(--color-fg)] hover:underline"
                                        onClick={() => toggleDetail(dkCons)}
                                      >
                                        <IconFolder className="opacity-70" />
                                        <span>
                                          Constraints ({table.constraints.length})
                                        </span>
                                        <span className="ml-auto">{detailOpen[dkCons] ? "▾" : "▸"}</span>
                                      </button>
                                      {detailOpen[dkCons] && (
                                        <ul className="tree-guide ml-2 mt-1 space-y-1.5 border-l border-[var(--color-border-subtle)]/60 pl-3">
                                          {table.constraints.map((c) => (
                                            <li key={c.constraintName} className="text-[11px] leading-snug">
                                              <span className="font-mono text-[var(--color-fg)]">{c.constraintName}</span>{" "}
                                              <ConstraintTypeBadge type={c.constraintType} />
                                              {c.columnNames.length ? (
                                                <span className="text-[var(--color-muted-fg)]">
                                                  {" "}
                                                  ({c.columnNames.join(", ")})
                                                </span>
                                              ) : null}
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                  )}

                                  {table.foreignKeys.length > 0 && (
                                    <div>
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 py-0.5 text-left font-medium text-[var(--color-fg)] hover:underline"
                                        onClick={() => toggleDetail(dkFk)}
                                      >
                                        <IconFolder className="opacity-70" />
                                        <span>
                                          FKs ({table.foreignKeys.length})
                                        </span>
                                        <span className="ml-auto">{detailOpen[dkFk] ? "▾" : "▸"}</span>
                                      </button>
                                      {detailOpen[dkFk] && (
                                        <ul className="tree-guide ml-2 mt-1 space-y-1.5 border-l border-[var(--color-border-subtle)]/60 pl-3">
                                          {table.foreignKeys.map((fk: MetadataForeignKey) => (
                                            <li key={fk.constraintName} className="text-[11px] leading-snug">
                                              <span className="font-mono text-[var(--color-fg)]">{fk.constraintName}</span>
                                              <div className="text-[var(--color-muted-fg)]">
                                                ({fk.columnNames.join(", ")}) → {fk.referencedSchema}.{fk.referencedTable}(
                                                {fk.referencedColumns.join(", ")})
                                              </div>
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                  )}

                                  {table.triggers.length > 0 && (
                                    <div>
                                      <button
                                        type="button"
                                        className="flex w-full items-center gap-2 py-0.5 text-left font-medium text-[var(--color-fg)] hover:underline"
                                        onClick={() => toggleDetail(dkTrg)}
                                      >
                                        <IconFolder className="opacity-70" />
                                        <span>
                                          Triggers ({table.triggers.length})
                                        </span>
                                        <span className="ml-auto">{detailOpen[dkTrg] ? "▾" : "▸"}</span>
                                      </button>
                                      {detailOpen[dkTrg] && (
                                        <ul className="tree-guide ml-2 mt-1 space-y-1.5 border-l border-[var(--color-border-subtle)]/60 pl-3">
                                          {table.triggers.map((tr) => (
                                            <li key={tr.triggerName} className="text-[11px]">
                                              <span className="font-mono text-[var(--color-fg)]">{tr.triggerName}</span>{" "}
                                              <span className="text-[var(--color-muted-fg)]">
                                                {tr.actionTiming} {tr.eventManipulation}
                                              </span>
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-2 py-1.5 text-left text-[length:var(--text-label)] font-semibold uppercase tracking-wide text-[var(--color-muted-fg)] hover:bg-[var(--color-surface-2)]"
                      onClick={() => toggleFolder(fkViews, false)}
                    >
                      <span className="flex items-center gap-2">
                        <IconFolder className="opacity-70" />
                        Views
                        <span className="tabular-nums font-normal normal-case text-[var(--color-muted-fg)]">
                          ({views.length})
                        </span>
                      </span>
                      <span>{openViews ? "▾" : "▸"}</span>
                    </button>
                    {openViews && (
                      <ul className="tree-guide ml-2 mt-1 space-y-1 border-l border-[var(--color-border-subtle)]/70 pl-4">
                        {views.length === 0 ? (
                          <li className="py-1 text-[length:var(--text-label)] italic text-[var(--color-muted-fg)]">
                            Nenhuma view.
                          </li>
                        ) : (
                          views.map((v) => (
                            <li key={v.viewName}>
                              <button
                                type="button"
                                className="flex w-full items-center gap-2 truncate rounded-[var(--radius-md)] px-2 py-1.5 text-left font-mono text-sm text-[var(--color-fg)] hover:bg-[var(--color-surface-2)]"
                                onContextMenu={(e) =>
                                  onCtxMenu(e, { kind: "view", schema: schema.schemaName, name: v.viewName })
                                }
                              >
                                <IconTable className="shrink-0 opacity-60" />
                                {v.viewName}
                              </button>
                              <ul className="tree-guide ml-3 mt-1 border-l border-[var(--color-border-subtle)]/60 pl-3 text-[length:var(--text-label)]">
                                {v.columns.map((c) => (
                                  <li key={c.columnName} className="leading-relaxed">
                                    <span className="font-mono text-[var(--color-fg)]">{c.columnName}</span>{" "}
                                    <span className="text-[10px] text-[var(--color-muted-fg)]">({c.dataType})</span>
                                  </li>
                                ))}
                              </ul>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-2 py-1.5 text-left text-[length:var(--text-label)] font-semibold uppercase tracking-wide text-[var(--color-muted-fg)] hover:bg-[var(--color-surface-2)]"
                      onClick={() => toggleFolder(fkEnums, false)}
                    >
                      <span className="flex items-center gap-2">
                        <IconFolder className="opacity-70" />
                        Enums
                        <span className="tabular-nums font-normal normal-case text-[var(--color-muted-fg)]">
                          ({enums.length})
                        </span>
                      </span>
                      <span>{openEnums ? "▾" : "▸"}</span>
                    </button>
                    {openEnums && (
                      <ul className="tree-guide ml-2 mt-1 space-y-2 border-l border-[var(--color-border-subtle)]/70 pl-4">
                        {enums.length === 0 ? (
                          <li className="py-1 text-[length:var(--text-label)] italic text-[var(--color-muted-fg)]">
                            Nenhum tipo enum.
                          </li>
                        ) : (
                          enums.map((en: MetadataEnumType) => (
                            <li key={en.typeName} className="text-[11px] leading-snug">
                              <span className="font-mono text-[var(--color-fg)]">{en.typeName}</span>
                              <div className="mt-0.5 max-w-full break-words text-[10px] text-[var(--color-muted-fg)]">
                                {en.labels.join(" · ")}
                              </div>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-2 rounded-[var(--radius-md)] px-2 py-1.5 text-left text-[length:var(--text-label)] font-semibold uppercase tracking-wide text-[var(--color-muted-fg)] hover:bg-[var(--color-surface-2)]"
                      onClick={() => toggleFolder(fkFns, false)}
                    >
                      <span className="flex items-center gap-2">
                        <IconFolder className="opacity-70" />
                        Funções
                        <span className="tabular-nums font-normal normal-case text-[var(--color-muted-fg)]">
                          ({functions.length})
                        </span>
                      </span>
                      <span>{openFns ? "▾" : "▸"}</span>
                    </button>
                    {openFns && (
                      <ul className="tree-guide ml-2 mt-1 space-y-0.5 border-l border-[var(--color-border-subtle)]/70 pl-4 font-mono text-[11px] text-[var(--color-fg)]">
                        {functions.length === 0 ? (
                          <li className="py-1 italic text-[var(--color-muted-fg)]">Nenhuma função.</li>
                        ) : (
                          functions.map((f) => (
                            <li key={`${f.functionName}-${f.identityArgs}`} className="truncate py-0.5">
                              {f.functionName}({f.identityArgs}) → {f.resultType}
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })
        )}
      </div>

      {menu ? (
        <>
          <div className="fixed inset-0 z-[199]" aria-hidden="true" onClick={() => setMenu(null)} />
          <div
            className="fixed z-[200] min-w-[140px] rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-surface)] py-1 shadow-[var(--shadow-soft)]"
            style={{ left: menu.x, top: menu.y }}
            role="menu"
            onClick={(e) => e.stopPropagation()}
          >
            {menuItems.map((item) => (
              <button
                key={item.label}
                type="button"
                className="block w-full px-3 py-2 text-left text-sm text-[var(--color-fg)] hover:bg-[var(--color-surface-2)]"
                onClick={item.fn}
              >
                {item.label}
              </button>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

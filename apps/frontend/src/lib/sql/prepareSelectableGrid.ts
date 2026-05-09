import pkg from "node-sql-parser";
import type { BaseFrom, From, Select } from "node-sql-parser/types";

import { isRelationMetadataView } from "../../features/tableCrud/tableMetadata";
import type { MetadataSchemaFull } from "../../services/api";

import { isSelectableSql } from "./isSelectableSql";

const { Parser } = pkg;
const parser = new Parser();

export type GridTableRef = { schema: string; table: string };

function stripTrailingSemicolon(sql: string): string {
  const trimmed = sql.trim();
  return trimmed.endsWith(";") ? trimmed.slice(0, -1).trimEnd() : trimmed;
}

function getAstSelect(sql: string): Select | null {
  try {
    const parsed = parser.parse(sql, { database: "postgresql" }) as {
      ast: Select | Select[];
    };
    const ast = Array.isArray(parsed.ast) ? parsed.ast[0] : parsed.ast;
    if (!ast || ast.type !== "select") {
      return null;
    }
    return ast;
  } catch {
    return null;
  }
}

/** Uma única tabela base no FROM (sem JOIN, sem subquery no FROM). */
export function inferSingleTableFromSelectable(sql: string): GridTableRef | null {
  const cleaned = stripTrailingSemicolon(sql);
  if (!isSelectableSql(cleaned)) {
    return null;
  }
  const ast = getAstSelect(cleaned);
  if (!ast) {
    return null;
  }
  if (ast._next || ast.set_op) {
    return null;
  }
  const from = ast.from;
  if (!from || !Array.isArray(from) || from.length !== 1) {
    return null;
  }
  const item = from[0] as From;
  if ("expr" in item && item.expr) {
    return null;
  }
  if ("join" in item && (item as { join?: string }).join) {
    return null;
  }
  const bf = item as BaseFrom;
  return { schema: bf.db ?? "public", table: bf.table };
}

function selectAlreadyProjectsCtid(ast: Select, tableAlias: string): boolean {
  const cols = ast.columns as Array<{ expr?: { type?: string; table?: unknown; column?: unknown } }>;
  if (!cols?.length) {
    return false;
  }
  for (const col of cols) {
    const ex = col.expr;
    if (!ex || ex.type !== "column_ref") {
      continue;
    }
    const c = ex.column;
    const name =
      typeof c === "string"
        ? c
        : c && typeof c === "object" && "expr" in c && (c as { expr?: { value?: string } }).expr
          ? (c as { expr: { value?: string } }).expr.value
          : undefined;
    const tblRaw = ex.table;
    const tbl =
      typeof tblRaw === "string"
        ? tblRaw
        : tblRaw && typeof tblRaw === "object" && "value" in tblRaw
          ? String((tblRaw as { value: string }).value)
          : null;
    if (name === "ctid" && (tbl === tableAlias || tbl === null)) {
      return true;
    }
  }
  return false;
}

function injectCtidAndQualifyStar(ast: Select): GridTableRef | null {
  const from = ast.from;
  if (!from || !Array.isArray(from) || from.length !== 1) {
    return null;
  }
  const item = from[0] as From;
  if ("expr" in item && item.expr) {
    return null;
  }
  if ("join" in item && (item as { join?: string }).join) {
    return null;
  }
  const bf = item as BaseFrom;
  const alias = bf.as ?? bf.table;
  const ref: GridTableRef = { schema: bf.db ?? "public", table: bf.table };

  if (selectAlreadyProjectsCtid(ast, alias)) {
    return ref;
  }

  const ctidColumn = {
    expr: {
      type: "column_ref" as const,
      table: alias,
      column: { expr: { type: "default" as const, value: "ctid" } },
      collate: null
    },
    as: null
  };

  const cols = ast.columns as Array<{ expr?: { type?: string; column?: unknown; table?: unknown } }>;
  if (!cols?.length) {
    return null;
  }

  ast.columns = cols as typeof ast.columns;
  for (const col of cols) {
    const ex = col.expr;
    if (ex?.type === "column_ref" && ex.column === "*") {
      ex.table = { type: "default", value: alias };
    }
  }

  (ast.columns as typeof ctidColumn[]).unshift(ctidColumn);
  return ref;
}

export type PrepareSelectableOptions = {
  /** Árvore de metadados; usada para não injetar `ctid` em SELECT sobre views (PostgreSQL não expõe ctid da view). */
  metadataSchemas?: MetadataSchemaFull[];
};

/**
 * Para SELECT sobre uma única tabela: injeta `alias.ctid` e qualifica `*` (evita duplicar ctid).
 * Sobre **views**, não injeta ctid (evita erro "column alias.ctid does not exist").
 * Devolve SQL a enviar ao backend + relação inferida para edição na grelha.
 */
export function prepareSelectableExecutionSql(
  sql: string,
  options?: PrepareSelectableOptions
): {
  executionSql: string;
  gridTarget: GridTableRef | null;
} {
  const cleaned = stripTrailingSemicolon(sql);
  if (!isSelectableSql(cleaned)) {
    return { executionSql: sql.trim(), gridTarget: null };
  }

  const ast = getAstSelect(cleaned);
  if (!ast || ast._next || ast.set_op) {
    return { executionSql: cleaned, gridTarget: inferSingleTableFromSelectable(cleaned) };
  }

  const inferred = inferSingleTableFromSelectable(cleaned);
  if (
    inferred &&
    options?.metadataSchemas?.length &&
    isRelationMetadataView(options.metadataSchemas, inferred.schema, inferred.table)
  ) {
    return { executionSql: cleaned, gridTarget: inferred };
  }

  const cloned = JSON.parse(JSON.stringify(ast)) as Select;
  const injectedRef = injectCtidAndQualifyStar(cloned);
  if (!injectedRef) {
    return {
      executionSql: cleaned,
      gridTarget: inferSingleTableFromSelectable(cleaned)
    };
  }

  try {
    const executionSql = parser.sqlify(cloned, { database: "postgresql" });
    return { executionSql, gridTarget: injectedRef };
  } catch {
    return { executionSql: cleaned, gridTarget: inferSingleTableFromSelectable(cleaned) };
  }
}

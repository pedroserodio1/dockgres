import Database from "better-sqlite3";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { AppEnv } from "../../config/env";
import { migrateSqlite } from "../settings/sqlite-migrate";
import {
  AppendHistoryInput,
  CreateFavoriteInput,
  CreateSnippetInput,
  CreateTabInput,
  FavoriteQuery,
  ListHistoryParams,
  ListHistoryResult,
  PatchFavoriteInput,
  PatchSnippetInput,
  PatchTabInput,
  QueryHistoryEntry,
  Snippet,
  WorkspaceTabRow
} from "./workspace.types";

function computeQueryHash(sql: string): string {
  const normalized = sql.trim().replace(/\s+/g, " ");
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

function rowToTab(row: Record<string, unknown>): WorkspaceTabRow {
  return {
    id: String(row.id),
    title: String(row.title),
    sqlText: String(row.sql_text ?? ""),
    connectionId: row.connection_id === null || row.connection_id === undefined ? null : String(row.connection_id),
    cursorJson: row.cursor_json === null || row.cursor_json === undefined ? null : String(row.cursor_json),
    lastResultJson:
      row.last_result_json === null || row.last_result_json === undefined ? null : String(row.last_result_json),
    sortIndex: Number(row.sort_index ?? 0),
    updatedAt: String(row.updated_at)
  };
}

function rowToHistory(row: Record<string, unknown>): QueryHistoryEntry {
  return {
    id: String(row.id),
    sqlText: String(row.sql_text),
    connectionId: row.connection_id === null || row.connection_id === undefined ? null : String(row.connection_id),
    createdAt: String(row.created_at),
    queryHash: String(row.query_hash),
    durationMs: Number(row.duration_ms),
    success: Boolean(Number(row.success)),
    errorMessage: row.error_message === null || row.error_message === undefined ? null : String(row.error_message)
  };
}

function rowToFavorite(row: Record<string, unknown>): FavoriteQuery {
  return {
    id: String(row.id),
    name: String(row.name),
    sqlText: String(row.sql_text),
    connectionId: row.connection_id === null || row.connection_id === undefined ? null : String(row.connection_id),
    createdAt: String(row.created_at),
    sourceHistoryId:
      row.source_history_id === null || row.source_history_id === undefined ? null : String(row.source_history_id)
  };
}

function rowToSnippet(row: Record<string, unknown>): Snippet {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(String(row.tags_json ?? "[]")) as unknown;
    if (Array.isArray(parsed)) {
      tags = parsed.filter((t): t is string => typeof t === "string");
    }
  } catch {
    tags = [];
  }
  return {
    id: String(row.id),
    title: String(row.title),
    body: String(row.body),
    tags,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}

export class WorkspaceRepository {
  private readonly db: Database.Database;
  private readonly historyMaxRows: number;

  constructor(env: AppEnv) {
    if (env.SQLITE_PATH !== ":memory:") {
      mkdirSync(dirname(env.SQLITE_PATH), { recursive: true });
    }
    this.db = new Database(env.SQLITE_PATH);
    this.db.pragma("journal_mode = WAL");
    migrateSqlite(this.db);
    this.historyMaxRows = env.QUERY_HISTORY_MAX_ROWS;
  }

  ping(): void {
    this.db.prepare("SELECT 1").get();
  }

  listTabs(): WorkspaceTabRow[] {
    const rows = this.db
      .prepare(
        `SELECT id, title, sql_text, connection_id, cursor_json, last_result_json, sort_index, updated_at
         FROM workspace_tabs ORDER BY sort_index ASC, updated_at ASC`
      )
      .all() as Record<string, unknown>[];
    return rows.map(rowToTab);
  }

  getTab(id: string): WorkspaceTabRow | null {
    const row = this.db
      .prepare(
        `SELECT id, title, sql_text, connection_id, cursor_json, last_result_json, sort_index, updated_at
         FROM workspace_tabs WHERE id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? rowToTab(row) : null;
  }

  createTab(input: CreateTabInput): WorkspaceTabRow {
    const id = randomUUID();
    const now = new Date().toISOString();
    const maxSort =
      (this.db.prepare("SELECT COALESCE(MAX(sort_index), -1) as m FROM workspace_tabs").get() as { m: number }).m + 1;
    const sortIndex = input.sortIndex ?? maxSort;
    const title = input.title.trim() || "Query";
    this.db
      .prepare(
        `INSERT INTO workspace_tabs (id, title, sql_text, connection_id, cursor_json, last_result_json, sort_index, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        title,
        input.sqlText ?? "",
        input.connectionId ?? null,
        input.cursorJson ?? null,
        input.lastResultJson ?? null,
        sortIndex,
        now
      );
    return this.getTab(id)!;
  }

  updateTab(id: string, input: PatchTabInput): WorkspaceTabRow | null {
    const existing = this.getTab(id);
    if (!existing) {
      return null;
    }
    const next: WorkspaceTabRow = {
      ...existing,
      title: input.title !== undefined ? input.title.trim() || existing.title : existing.title,
      sqlText: input.sqlText !== undefined ? input.sqlText : existing.sqlText,
      connectionId: input.connectionId !== undefined ? input.connectionId : existing.connectionId,
      cursorJson: input.cursorJson !== undefined ? input.cursorJson : existing.cursorJson,
      lastResultJson: input.lastResultJson !== undefined ? input.lastResultJson : existing.lastResultJson,
      sortIndex: input.sortIndex !== undefined ? input.sortIndex : existing.sortIndex,
      updatedAt: new Date().toISOString()
    };
    this.db
      .prepare(
        `UPDATE workspace_tabs SET title = ?, sql_text = ?, connection_id = ?, cursor_json = ?, last_result_json = ?, sort_index = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(
        next.title,
        next.sqlText,
        next.connectionId,
        next.cursorJson,
        next.lastResultJson,
        next.sortIndex,
        next.updatedAt,
        id
      );
    return next;
  }

  deleteTab(id: string): boolean {
    const res = this.db.prepare("DELETE FROM workspace_tabs WHERE id = ?").run(id);
    return res.changes > 0;
  }

  reorderTabs(orderedIds: string[]): void {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(
      "UPDATE workspace_tabs SET sort_index = ?, updated_at = ? WHERE id = ?"
    );
    const tx = this.db.transaction(() => {
      orderedIds.forEach((tabId, index) => {
        stmt.run(index, now, tabId);
      });
    });
    tx();
  }

  appendHistory(input: AppendHistoryInput): QueryHistoryEntry {
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    const queryHash = computeQueryHash(input.sqlText);
    this.db
      .prepare(
        `INSERT INTO query_history (id, sql_text, connection_id, created_at, query_hash, duration_ms, success, error_message)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.sqlText,
        input.connectionId ?? null,
        createdAt,
        queryHash,
        input.durationMs,
        input.success ? 1 : 0,
        input.errorMessage ?? null
      );

    this.enforceHistoryLimit();

    const row = this.db.prepare("SELECT * FROM query_history WHERE id = ?").get(id) as Record<string, unknown>;
    return rowToHistory(row);
  }

  private enforceHistoryLimit(): void {
    const countRow = this.db.prepare("SELECT COUNT(*) as c FROM query_history").get() as { c: number };
    const excess = countRow.c - this.historyMaxRows;
    if (excess <= 0) {
      return;
    }
    const toDelete = this.db
      .prepare(
        `SELECT id FROM query_history ORDER BY datetime(created_at) ASC LIMIT ?`
      )
      .all(excess) as { id: string }[];
    const del = this.db.prepare("DELETE FROM query_history WHERE id = ?");
    for (const row of toDelete) {
      del.run(row.id);
    }
  }

  listHistory(params: ListHistoryParams): ListHistoryResult {
    const page = Math.max(1, params.page);
    const pageSize = Math.min(100, Math.max(1, params.pageSize));
    const offset = (page - 1) * pageSize;

    const conditions: string[] = [];
    const bind: unknown[] = [];

    if (params.connectionId !== undefined && params.connectionId !== null && params.connectionId !== "") {
      conditions.push("connection_id = ?");
      bind.push(params.connectionId);
    }

    if (params.q && params.q.trim()) {
      conditions.push("INSTR(LOWER(sql_text), LOWER(?)) > 0");
      bind.push(params.q.trim());
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const countSql = `SELECT COUNT(*) as c FROM query_history ${whereClause}`;
    const total = (this.db.prepare(countSql).get(...bind) as { c: number }).c;

    const listSql = `
      SELECT id, sql_text, connection_id, created_at, query_hash, duration_ms, success, error_message
      FROM query_history
      ${whereClause}
      ORDER BY datetime(created_at) DESC
      LIMIT ? OFFSET ?
    `;
    const rows = this.db.prepare(listSql).all(...bind, pageSize, offset) as Record<string, unknown>[];

    return {
      items: rows.map(rowToHistory),
      total,
      page,
      pageSize
    };
  }

  deleteHistory(id: string): boolean {
    const res = this.db.prepare("DELETE FROM query_history WHERE id = ?").run(id);
    return res.changes > 0;
  }

  listFavorites(): FavoriteQuery[] {
    const rows = this.db
      .prepare(
        `SELECT id, name, sql_text, connection_id, created_at, source_history_id FROM favorite_queries ORDER BY datetime(created_at) DESC`
      )
      .all() as Record<string, unknown>[];
    return rows.map(rowToFavorite);
  }

  createFavorite(input: CreateFavoriteInput): FavoriteQuery {
    const id = randomUUID();
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO favorite_queries (id, name, sql_text, connection_id, created_at, source_history_id)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, input.name.trim(), input.sqlText, input.connectionId ?? null, createdAt, input.sourceHistoryId ?? null);
    const row = this.db
      .prepare("SELECT id, name, sql_text, connection_id, created_at, source_history_id FROM favorite_queries WHERE id = ?")
      .get(id) as Record<string, unknown>;
    return rowToFavorite(row);
  }

  updateFavorite(id: string, input: PatchFavoriteInput): FavoriteQuery | null {
    const existing = this.db
      .prepare("SELECT * FROM favorite_queries WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      return null;
    }
    const cur = rowToFavorite(existing);
    const name = input.name !== undefined ? input.name.trim() : cur.name;
    const sqlText = input.sqlText !== undefined ? input.sqlText : cur.sqlText;
    const connectionId = input.connectionId !== undefined ? input.connectionId : cur.connectionId;
    this.db
      .prepare("UPDATE favorite_queries SET name = ?, sql_text = ?, connection_id = ? WHERE id = ?")
      .run(name, sqlText, connectionId, id);
    const row = this.db.prepare("SELECT * FROM favorite_queries WHERE id = ?").get(id) as Record<string, unknown>;
    return rowToFavorite(row);
  }

  deleteFavorite(id: string): boolean {
    const res = this.db.prepare("DELETE FROM favorite_queries WHERE id = ?").run(id);
    return res.changes > 0;
  }

  listSnippets(tagFilter?: string): Snippet[] {
    const rows = this.db
      .prepare(`SELECT id, title, body, tags_json, created_at, updated_at FROM snippets ORDER BY datetime(updated_at) DESC`)
      .all() as Record<string, unknown>[];
    const snippets = rows.map(rowToSnippet);
    if (!tagFilter || !tagFilter.trim()) {
      return snippets;
    }
    const t = tagFilter.trim().toLowerCase();
    return snippets.filter((s) => s.tags.some((x) => x.toLowerCase() === t));
  }

  createSnippet(input: CreateSnippetInput): Snippet {
    const id = randomUUID();
    const now = new Date().toISOString();
    const tags = input.tags ?? [];
    this.db
      .prepare(
        `INSERT INTO snippets (id, title, body, tags_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(id, input.title.trim(), input.body, JSON.stringify(tags), now, now);
    const row = this.db.prepare("SELECT * FROM snippets WHERE id = ?").get(id) as Record<string, unknown>;
    return rowToSnippet(row);
  }

  updateSnippet(id: string, input: PatchSnippetInput): Snippet | null {
    const existing = this.db.prepare("SELECT * FROM snippets WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      return null;
    }
    const cur = rowToSnippet(existing);
    const title = input.title !== undefined ? input.title.trim() : cur.title;
    const body = input.body !== undefined ? input.body : cur.body;
    const tags = input.tags !== undefined ? input.tags : cur.tags;
    const now = new Date().toISOString();
    this.db
      .prepare("UPDATE snippets SET title = ?, body = ?, tags_json = ?, updated_at = ? WHERE id = ?")
      .run(title, body, JSON.stringify(tags), now, id);
    const row = this.db.prepare("SELECT * FROM snippets WHERE id = ?").get(id) as Record<string, unknown>;
    return rowToSnippet(row);
  }

  deleteSnippet(id: string): boolean {
    const res = this.db.prepare("DELETE FROM snippets WHERE id = ?").run(id);
    return res.changes > 0;
  }
}

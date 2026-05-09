import type { QueryExecutionResult } from "../editor/editor.types";

export type WorkspaceTabRow = {
  id: string;
  title: string;
  sqlText: string;
  connectionId: string | null;
  cursorJson: string | null;
  lastResultJson: string | null;
  sortIndex: number;
  updatedAt: string;
};

export type CreateTabInput = {
  title: string;
  sqlText?: string;
  connectionId?: string | null;
  cursorJson?: string | null;
  lastResultJson?: string | null;
  sortIndex?: number;
};

export type PatchTabInput = {
  title?: string;
  sqlText?: string;
  connectionId?: string | null;
  cursorJson?: string | null;
  lastResultJson?: string | null;
  sortIndex?: number;
};

export type QueryHistoryEntry = {
  id: string;
  sqlText: string;
  connectionId: string | null;
  createdAt: string;
  queryHash: string;
  durationMs: number;
  success: boolean;
  errorMessage: string | null;
};

export type AppendHistoryInput = {
  sqlText: string;
  connectionId?: string | null;
  durationMs: number;
  success: boolean;
  errorMessage?: string | null;
};

export type ListHistoryParams = {
  q?: string;
  connectionId?: string | null;
  page: number;
  pageSize: number;
};

export type ListHistoryResult = {
  items: QueryHistoryEntry[];
  total: number;
  page: number;
  pageSize: number;
};

export type FavoriteQuery = {
  id: string;
  name: string;
  sqlText: string;
  connectionId: string | null;
  createdAt: string;
  sourceHistoryId: string | null;
};

export type CreateFavoriteInput = {
  name: string;
  sqlText: string;
  connectionId?: string | null;
  sourceHistoryId?: string | null;
};

export type PatchFavoriteInput = {
  name?: string;
  sqlText?: string;
  connectionId?: string | null;
};

export type Snippet = {
  id: string;
  title: string;
  body: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

export type CreateSnippetInput = {
  title: string;
  body: string;
  tags?: string[];
};

export type PatchSnippetInput = {
  title?: string;
  body?: string;
  tags?: string[];
};

/** Limita linhas do resultado persistido na aba (evita SQLite gigante). */
export const TAB_RESULT_MAX_ROWS = 100;

export function truncateQueryResultForTab(result: QueryExecutionResult, maxRows: number): QueryExecutionResult {
  const rows = result.rows.slice(0, maxRows);
  return {
    ...result,
    rows,
    rowCount: result.rowCount
  };
}

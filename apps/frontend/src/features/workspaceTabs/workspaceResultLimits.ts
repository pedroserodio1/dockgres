import type { QueryResult } from "../../services/api";

/** Alinhado ao backend TAB_RESULT_MAX_ROWS */
export const TAB_RESULT_MAX_ROWS = 100;

export function truncateQueryResultForTab(result: QueryResult): QueryResult {
  return {
    ...result,
    rows: result.rows.slice(0, TAB_RESULT_MAX_ROWS)
  };
}

export function tabResultJson(result: QueryResult | null): string | null {
  if (!result) {
    return null;
  }
  return JSON.stringify(truncateQueryResultForTab(result));
}

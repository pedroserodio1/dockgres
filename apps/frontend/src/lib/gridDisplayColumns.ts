/** Colunas incluídas para identificar linhas mas ocultas na grelha. */
export function isHiddenResultColumn(columnName: string): boolean {
  return columnName.toLowerCase() === "ctid";
}

export function visibleResultColumns(columns: string[]): string[] {
  return columns.filter((c) => !isHiddenResultColumn(c));
}

/** True se o resultado atual inclui a coluna usada para ordenação (evita ORDER BY coluna de uma query anterior). */
export function resultIncludesSortColumn(columns: string[] | undefined, sortColumn: string): boolean {
  if (!sortColumn.trim() || !columns?.length) {
    return false;
  }
  return columns.some((c) => c === sortColumn || c.toLowerCase() === sortColumn.toLowerCase());
}

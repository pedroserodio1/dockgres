/** SQL único, sem `;` final — alinhado ao backend ensureSingleStatement + ensureSelectableSql */
export function isSelectableSql(sql: string): boolean {
  const trimmed = sql.trim();
  if (!trimmed) {
    return false;
  }
  const cleaned = trimmed.endsWith(";") ? trimmed.slice(0, -1).trimEnd() : trimmed;
  return /^(WITH|SELECT)\b/is.test(cleaned);
}

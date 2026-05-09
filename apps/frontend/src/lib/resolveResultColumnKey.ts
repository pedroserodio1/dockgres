/** Alinha o nome vindo do metadata com a chave real em `result.columns` (ex.: case do driver). */
export function resolveResultColumnKey(
  resultColumns: string[],
  logicalName: string
): string | undefined {
  if (resultColumns.includes(logicalName)) {
    return logicalName;
  }
  const ll = logicalName.toLowerCase();
  return resultColumns.find((c) => c.toLowerCase() === ll);
}

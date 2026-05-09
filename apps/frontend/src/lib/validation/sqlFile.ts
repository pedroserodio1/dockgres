/** Extensão aceite para importação SQL (case-insensitive no nome). */
export const SQL_FILE_EXTENSION = ".sql";

const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

export type SqlFileValidationResult =
  | { ok: true }
  | { ok: false; message: string };

export function validateSqlFileName(fileName: string): SqlFileValidationResult {
  const trimmed = fileName.trim();
  if (!trimmed) {
    return { ok: false, message: "Nome do ficheiro em falta." };
  }
  const lower = trimmed.toLowerCase();
  if (!lower.endsWith(SQL_FILE_EXTENSION)) {
    return { ok: false, message: "Apenas ficheiros .sql são aceites." };
  }
  return { ok: true };
}

export function validateSqlFileSize(byteLength: number, maxBytes = DEFAULT_MAX_BYTES): SqlFileValidationResult {
  if (byteLength <= 0) {
    return { ok: false, message: "O ficheiro está vazio." };
  }
  if (byteLength > maxBytes) {
    return { ok: false, message: `O ficheiro excede o limite de ${Math.round(maxBytes / (1024 * 1024))} MB.` };
  }
  return { ok: true };
}

export function validateSqlFile(file: File, maxBytes = DEFAULT_MAX_BYTES): SqlFileValidationResult {
  const nameResult = validateSqlFileName(file.name);
  if (!nameResult.ok) {
    return nameResult;
  }
  return validateSqlFileSize(file.size, maxBytes);
}

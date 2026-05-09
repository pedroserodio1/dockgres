const PG_AUTH_CODES = new Set(["28P01", "28000"]);

export type PgTaggedError = { message: string; code?: string; position?: string };

export function isDatabaseError(error: unknown): error is PgTaggedError {
  return (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof (error as PgTaggedError).message === "string" &&
    "code" in error &&
    typeof (error as PgTaggedError).code === "string" &&
    /^[0-9A-Z]{5}$/.test((error as PgTaggedError).code as string)
  );
}

export function isPgAuthenticationFailure(error: unknown): boolean {
  if (!isDatabaseError(error)) {
    return false;
  }
  return PG_AUTH_CODES.has(error.code as string);
}

/** Mensagem para o cliente: evita repetir payloads sensíveis do driver. */
export function safePostgresAuthMessage(error: unknown): string {
  if (!isPgAuthenticationFailure(error)) {
    return "Falha ao conectar ao PostgreSQL.";
  }
  const codeMessage =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: string }).code === "28P01"
      ? "Autenticação rejeitada (usuário/senha)."
      : "Erro de autenticação com o servidor.";
  return codeMessage;
}

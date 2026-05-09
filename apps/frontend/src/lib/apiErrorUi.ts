/** Abre o modal de conexão só para falhas de autenticação com o servidor. */
export function shouldOpenConnectionModalOnError(code: string): boolean {
  return code === "PG_AUTH_FAILED";
}

/**
 * Sugestão curta quando o Postgres trata literais com aspas duplas como identificadores.
 */
export function appendPostgresStringLiteralHint(message: string): string {
  if (!message) {
    return message;
  }
  const lower = message.toLowerCase();
  const looksLikeQuotedIdentifierConfusion =
    /column\s+"[^"]+"\s+does\s+not\s+exist/i.test(message) ||
    (lower.includes("column") && lower.includes("does not exist") && /"[^"]+"/.test(message));
  if (!looksLikeQuotedIdentifierConfusion) {
    return message;
  }
  return `${message} — Dica: em PostgreSQL, textos literais usam aspas simples ('valor'), não duplas ("valor" é nome de coluna).`;
}

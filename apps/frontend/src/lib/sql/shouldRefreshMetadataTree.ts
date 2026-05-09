/** Recarrega a árvore de schema após comandos que alteram objetos do catálogo. */
export function shouldRefreshMetadataTree(command: string): boolean {
  const token = command.trim().split(/\s+/)[0]?.toUpperCase() ?? "";
  return token === "CREATE" || token === "ALTER" || token === "DROP";
}

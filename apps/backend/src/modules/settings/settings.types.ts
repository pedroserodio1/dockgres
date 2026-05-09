export type StoredConnection = {
  id: string;
  name: string;
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  createdAt: string;
};

/** Resposta HTTP: senha mascarada; nunca expõe o segredo real. */
export type StoredConnectionPublic = Omit<StoredConnection, "password"> & {
  password: string;
};

export type AppSettings = {
  theme: "dark" | "light";
  editorFontSize: number;
  editorWordWrap: "on" | "off";
  sqlTimeoutMs: number;
  defaultRowLimit: number;
  sidebarWidth: number;
  resultsHeight: number;
  layoutMode: "legacy" | "v2";
  shortcuts: {
    execute: string;
    validate: string;
  };
};

export type CreateConnectionInput = Omit<StoredConnection, "id" | "createdAt">;

export type UpdateConnectionInput = {
  name?: string;
  host?: string;
  port?: number;
  user?: string;
  /** Se omitido ou string vazia, mantém a senha já armazenada. */
  password?: string;
  database?: string;
};

export const WORKSPACE_DEFAULT_SCOPE = "default";

export type WorkspacePrefs = {
  activeConnectionId: string | null;
  /** Aba do editor ativa (workspace multi-tab). */
  activeTabId: string | null;
};

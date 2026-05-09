export type ApiSuccess<T> = { success: true; data: T; error: null };
export type ApiError = { success: false; data: null; error: { code: string; message: string } };
export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export type QueryResult = {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  command: string;
  durationMs: number;
  /** Metadados quando o resultado veio de execute-paged */
  page?: number;
  pageSize?: number;
  /** Total de linhas do conjunto (null se countMode skip ou indisponível) */
  total?: number | null;
};

export type ImportChunkResult = {
  inserted: number;
  chunkIndex: number;
  errors: Array<{ rowIndex: number; message: string }>;
};

export type MetadataColumn = {
  columnName: string;
  dataType: string;
  isNullable: boolean;
  isPrimaryKey: boolean;
  isIdentity?: boolean;
  isGenerated?: boolean;
  udtSchema?: string;
  udtName?: string;
  enumLabels?: string[];
};

export type MetadataTable = { tableName: string; columns: MetadataColumn[] };
export type MetadataSchema = { schemaName: string; tables: MetadataTable[] };

export type MetadataTreeFullVersion = 1;

export type MetadataIndex = {
  indexName: string;
  unique: boolean;
  primary: boolean;
  columnNames: string[];
};

export type MetadataConstraint = {
  constraintName: string;
  constraintType: string;
  columnNames: string[];
};

export type MetadataForeignKey = {
  constraintName: string;
  columnNames: string[];
  referencedSchema: string;
  referencedTable: string;
  referencedColumns: string[];
};

export type MetadataTrigger = {
  triggerName: string;
  eventManipulation: string;
  actionTiming: string;
  actionOrientation: string;
};

export type MetadataTableFull = {
  tableName: string;
  columns: MetadataColumn[];
  indexes: MetadataIndex[];
  constraints: MetadataConstraint[];
  foreignKeys: MetadataForeignKey[];
  triggers: MetadataTrigger[];
};

export type MetadataViewColumn = {
  columnName: string;
  dataType: string;
  isNullable: boolean;
};

export type MetadataView = {
  viewName: string;
  columns: MetadataViewColumn[];
};

export type MetadataFunction = {
  functionName: string;
  identityArgs: string;
  resultType: string;
};

export type MetadataEnumType = {
  typeName: string;
  labels: string[];
};

export type MetadataSchemaFull = {
  schemaName: string;
  tables: MetadataTableFull[];
  views: MetadataView[];
  functions: MetadataFunction[];
  enums: MetadataEnumType[];
};

export type MetadataTreeFull = {
  version: MetadataTreeFullVersion;
  schemas: MetadataSchemaFull[];
};

export type SqlTemplatesKind = "table" | "view";

export type SqlTemplatesResult = {
  select: string | null;
  insert: string | null;
  update: string | null;
  delete: string | null;
};

/** Lista/API pública — senha mascarada pelo backend. */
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

export type PatchStoredConnectionPayload = {
  name?: string;
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
};

export type WorkspacePrefs = {
  activeConnectionId: string | null;
  activeTabId: string | null;
};

export type WorkspaceTabDto = {
  id: string;
  title: string;
  sqlText: string;
  connectionId: string | null;
  cursorJson: string | null;
  lastResultJson: string | null;
  sortIndex: number;
  updatedAt: string;
};

export type QueryHistoryEntryDto = {
  id: string;
  sqlText: string;
  connectionId: string | null;
  createdAt: string;
  queryHash: string;
  durationMs: number;
  success: boolean;
  errorMessage: string | null;
};

export type QueryHistoryListDto = {
  items: QueryHistoryEntryDto[];
  total: number;
  page: number;
  pageSize: number;
};

export type FavoriteQueryDto = {
  id: string;
  name: string;
  sqlText: string;
  connectionId: string | null;
  createdAt: string;
  sourceHistoryId: string | null;
};

export type SnippetDto = {
  id: string;
  title: string;
  body: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

export type MonitorLockRow = {
  locktype: string;
  mode: string;
  granted: boolean;
  pid: number;
  datname: string | null;
  usename: string | null;
  applicationName: string | null;
  waitEventType: string | null;
  waitEvent: string | null;
  queryStart: string | null;
  querySnippet: string | null;
};

export type MonitorLongQueryRow = {
  pid: number;
  datname: string | null;
  usename: string | null;
  state: string;
  durationSeconds: number;
  querySnippet: string | null;
};

export type MonitorSessionsResult = {
  byState: Array<{ state: string; count: number }>;
  byWaitEventType: Array<{ waitEventType: string; count: number }>;
  avgQueryTimeMs: number | null;
  statementsAvailable: boolean;
};

export type MonitorQueryParams = {
  connectionId?: string;
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  datname?: string;
  usename?: string;
  minDurationSeconds?: number;
};

function buildMonitorQuery(params: MonitorQueryParams): string {
  const sp = new URLSearchParams();
  if (params.connectionId) sp.set("connectionId", params.connectionId);
  if (params.host !== undefined) sp.set("host", params.host);
  if (params.port !== undefined) sp.set("port", String(params.port));
  if (params.user !== undefined) sp.set("user", params.user);
  if (params.password !== undefined) sp.set("password", params.password);
  if (params.database !== undefined) sp.set("database", params.database);
  if (params.datname) sp.set("datname", params.datname);
  if (params.usename) sp.set("usename", params.usename);
  if (params.minDurationSeconds !== undefined) sp.set("minDurationSeconds", String(params.minDurationSeconds));
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export type CreateTabPayload = {
  title: string;
  sqlText?: string;
  connectionId?: string | null;
  cursorJson?: string | null;
  lastResultJson?: string | null;
  sortIndex?: number;
};

export type PatchTabPayload = {
  title?: string;
  sqlText?: string;
  connectionId?: string | null;
  cursorJson?: string | null;
  lastResultJson?: string | null;
  sortIndex?: number;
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
  shortcuts: { execute: string; validate: string };
};

function resolveFetchUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const origin =
    typeof window !== "undefined" &&
    window.location?.origin &&
    window.location.origin !== "null"
      ? window.location.origin
      : "http://localhost";
  return new URL(path, origin).toString();
}

async function request<T>(path: string, options?: RequestInit): Promise<ApiResponse<T>> {
  const headers = new Headers(options?.headers ?? undefined);
  const hasBody = options?.body !== undefined && options?.body !== null;
  if (hasBody && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  const response = await fetch(resolveFetchUrl(path), {
    ...options,
    headers
  });
  return (await response.json()) as ApiResponse<T>;
}

export type ExportBlobOk = { success: true; blob: Blob; filename: string };

/** Export CSV/JSON (corpo bruto, não envelope JSON). */
export async function exportEditorBlob(payload: {
  sql: string;
  connectionId?: string;
  format: "csv" | "json";
  columns?: string[];
}): Promise<ExportBlobOk | ApiError> {
  const headers = new Headers({ "content-type": "application/json" });
  const response = await fetch(resolveFetchUrl("/api/editor/export"), {
    method: "POST",
    headers,
    body: JSON.stringify(payload)
  });
  const ct = response.headers.get("content-type") ?? "";
  if (!response.ok) {
    if (ct.includes("application/json")) {
      return (await response.json()) as ApiError;
    }
    return {
      success: false,
      data: null,
      error: { code: "EXPORT_FAILED", message: response.statusText || "Falha na exportação." }
    };
  }
  const cd = response.headers.get("content-disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(cd);
  const filename = match?.[1] ?? `dockgres-export.${payload.format}`;
  const blob = await response.blob();
  return { success: true, blob, filename };
}

export type TestConnectionPayload =
  | { connectionId: string }
  | Pick<StoredConnection, "host" | "port" | "user" | "password" | "database">;

function buildEditorConnectionQuery(connectionId?: string): string {
  return connectionId ? `?connectionId=${connectionId}` : "";
}

export const api = {
  metadataTree: (connectionId?: string) =>
    request<MetadataSchema[]>(`/api/editor/metadata/tree${buildEditorConnectionQuery(connectionId)}`),
  metadataTreeFull: (connectionId?: string, sections?: string[]) => {
    const sp = new URLSearchParams();
    if (connectionId) sp.set("connectionId", connectionId);
    if (sections?.length) sp.set("sections", sections.join(","));
    const qs = sp.toString();
    return request<MetadataTreeFull>(`/api/editor/metadata/tree/full${qs ? `?${qs}` : ""}`);
  },
  sqlTemplates: (params: {
    schema: string;
    objectName: string;
    kind: SqlTemplatesKind;
    connectionId?: string;
    limit?: number;
  }) => {
    const sp = new URLSearchParams();
    sp.set("schema", params.schema);
    sp.set("objectName", params.objectName);
    sp.set("kind", params.kind);
    if (params.connectionId) sp.set("connectionId", params.connectionId);
    if (params.limit != null) sp.set("limit", String(params.limit));
    return request<SqlTemplatesResult>(`/api/editor/metadata/sql-templates?${sp.toString()}`);
  },
  executeSql: (sql: string, connectionId?: string) =>
    request<QueryResult>("/api/editor/query/execute", {
      method: "POST",
      body: JSON.stringify({ sql, connectionId })
    }),
  executeSqlPaged: (payload: {
    sql: string;
    connectionId?: string;
    page: number;
    pageSize: number;
    sort?: Array<{ column: string; direction: "asc" | "desc" }>;
    countMode?: "exact" | "skip";
  }) =>
    request<QueryResult>("/api/editor/query/execute-paged", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  importTableChunk: (payload: {
    schema: string;
    table: string;
    connectionId?: string;
    rows: Record<string, unknown>[];
    chunkIndex?: number;
    chunkTotal?: number;
    rowOffsetBase?: number;
  }) =>
    request<ImportChunkResult>("/api/editor/table/import", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  validateSql: (sql: string, connectionId?: string) =>
    request<{ valid: boolean }>("/api/editor/query/validate", {
      method: "POST",
      body: JSON.stringify({ sql, connectionId })
    }),
  createTable: (payload: unknown) =>
    request<{ created: boolean }>("/api/editor/table/create", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  insertRow: (payload: unknown) =>
    request<QueryResult>("/api/editor/table/insert", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  updateRow: (payload: unknown) =>
    request<QueryResult>("/api/editor/table/update", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  getSettings: () => request<AppSettings>("/api/settings"),
  putSettings: (settings: AppSettings) =>
    request<AppSettings>("/api/settings", { method: "PUT", body: JSON.stringify(settings) }),
  getWorkspacePrefs: () => request<WorkspacePrefs>("/api/settings/workspace"),
  putWorkspacePrefs: (prefs: WorkspacePrefs) =>
    request<WorkspacePrefs>("/api/settings/workspace", { method: "PUT", body: JSON.stringify(prefs) }),
  listConnections: () => request<StoredConnection[]>("/api/settings/connections"),
  getConnection: (id: string) => request<StoredConnection>(`/api/settings/connections/${id}`),
  createConnection: (payload: Omit<StoredConnection, "id" | "createdAt">) =>
    request<StoredConnection>("/api/settings/connections", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  patchConnection: (id: string, payload: PatchStoredConnectionPayload) =>
    request<StoredConnection>(`/api/settings/connections/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    }),
  testConnection: (payload: TestConnectionPayload) =>
    request<{ ok: boolean }>("/api/settings/connections/test", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  deleteConnection: (id: string) =>
    request<{ deleted: boolean }>(`/api/settings/connections/${id}`, { method: "DELETE" }),

  listWorkspaceTabs: () => request<WorkspaceTabDto[]>("/api/workspace/tabs"),
  getWorkspaceTab: (id: string) => request<WorkspaceTabDto>(`/api/workspace/tabs/${id}`),
  createWorkspaceTab: (payload: CreateTabPayload) =>
    request<WorkspaceTabDto>("/api/workspace/tabs", { method: "POST", body: JSON.stringify(payload) }),
  patchWorkspaceTab: (id: string, payload: PatchTabPayload) =>
    request<WorkspaceTabDto>(`/api/workspace/tabs/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteWorkspaceTab: (id: string) =>
    request<{ deleted: boolean }>(`/api/workspace/tabs/${id}`, { method: "DELETE" }),
  reorderWorkspaceTabs: (orderedIds: string[]) =>
    request<{ ok: boolean }>("/api/workspace/tabs/order", {
      method: "PUT",
      body: JSON.stringify({ orderedIds })
    }),

  listQueryHistory: (params?: { q?: string; connectionId?: string; page?: number; pageSize?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set("q", params.q);
    if (params?.connectionId) sp.set("connectionId", params.connectionId);
    if (params?.page) sp.set("page", String(params.page));
    if (params?.pageSize) sp.set("pageSize", String(params.pageSize));
    const qs = sp.toString();
    return request<QueryHistoryListDto>(`/api/workspace/query-history${qs ? `?${qs}` : ""}`);
  },
  deleteQueryHistoryEntry: (id: string) =>
    request<{ deleted: boolean }>(`/api/workspace/query-history/${id}`, { method: "DELETE" }),

  listFavoriteQueries: () => request<FavoriteQueryDto[]>("/api/workspace/favorites"),
  createFavoriteQuery: (payload: {
    name: string;
    sqlText: string;
    connectionId?: string | null;
    sourceHistoryId?: string | null;
  }) =>
    request<FavoriteQueryDto>("/api/workspace/favorites", { method: "POST", body: JSON.stringify(payload) }),
  patchFavoriteQuery: (
    id: string,
    payload: { name?: string; sqlText?: string; connectionId?: string | null }
  ) =>
    request<FavoriteQueryDto>(`/api/workspace/favorites/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteFavoriteQuery: (id: string) =>
    request<{ deleted: boolean }>(`/api/workspace/favorites/${id}`, { method: "DELETE" }),

  listSnippets: (tag?: string) =>
    request<SnippetDto[]>(`/api/workspace/snippets${tag ? `?tag=${encodeURIComponent(tag)}` : ""}`),
  createSnippet: (payload: { title: string; body: string; tags?: string[] }) =>
    request<SnippetDto>("/api/workspace/snippets", { method: "POST", body: JSON.stringify(payload) }),
  patchSnippet: (id: string, payload: { title?: string; body?: string; tags?: string[] }) =>
    request<SnippetDto>(`/api/workspace/snippets/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteSnippet: (id: string) =>
    request<{ deleted: boolean }>(`/api/workspace/snippets/${id}`, { method: "DELETE" }),

  monitorLocks: (params: MonitorQueryParams, init?: RequestInit) =>
    request<MonitorLockRow[]>(`/api/monitor/locks${buildMonitorQuery(params)}`, init),
  monitorLongQueries: (params: MonitorQueryParams, init?: RequestInit) =>
    request<MonitorLongQueryRow[]>(`/api/monitor/long-queries${buildMonitorQuery(params)}`, init),
  monitorSessions: (params: MonitorQueryParams, init?: RequestInit) =>
    request<MonitorSessionsResult>(`/api/monitor/sessions${buildMonitorQuery(params)}`, init)
};

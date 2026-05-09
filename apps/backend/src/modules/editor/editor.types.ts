export type SqlConnectionInput = {
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
};

export type ResolvedSqlConnectionInput = Required<
  Pick<SqlConnectionInput, "host" | "port" | "user" | "password" | "database">
>;

export type QueryExecutionResult = {
  columns: string[];
  rows: Record<string, unknown>[];
  rowCount: number;
  command: string;
  durationMs: number;
};

/** Resultado de SELECT paginado (execute-paged). */
export type PagedQueryExecutionResult = QueryExecutionResult & {
  page: number;
  pageSize: number;
  /** Total de linhas do conjunto; null se countMode for skip ou indisponível. */
  total: number | null;
};

export type TableColumnMeta = {
  columnName: string;
  dataType: string;
  isNullable: boolean;
  /** false para identity, generated ou serial/nextval */
  insertable: boolean;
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
  /** identity / serial gerido pelo Postgres — não atualizar na grelha */
  isIdentity?: boolean;
  /** ALWAYS / STORED generated — não atualizar na grelha */
  isGenerated?: boolean;
  /** information_schema — útil para USER-DEFINED */
  udtSchema?: string;
  udtName?: string;
  /** Valores do tipo enum (ordem pg_enum); só preenchido para colunas enum */
  enumLabels?: string[];
};

export type MetadataTable = {
  tableName: string;
  columns: MetadataColumn[];
};

export type MetadataSchema = {
  schemaName: string;
  tables: MetadataTable[];
};

/** Versão 1 — árvore enriquecida (indexes, constraints, FKs, triggers, views, functions). */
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

/** Tipo ENUM no Postgres (pg_enum), por schema. */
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

export type CreateTableColumnInput = {
  name: string;
  type: string;
  nullable?: boolean;
  primaryKey?: boolean;
};

export type CreateTableInput = {
  schema: string;
  table: string;
  columns: CreateTableColumnInput[];
};

export type InsertRowInput = {
  schema: string;
  table: string;
  values: Record<string, unknown>;
};

export type UpdateRowInput = {
  schema: string;
  table: string;
  where: Record<string, unknown>;
  values: Record<string, unknown>;
};

import type {
  MetadataColumn,
  MetadataSchemaFull,
  MetadataTableFull,
  MetadataView
} from "../../services/api";

export function findTableFull(
  schemas: MetadataSchemaFull[],
  schema: string,
  table: string
): MetadataTableFull | undefined {
  const s = schemas.find((x) => x.schemaName === schema);
  return s?.tables.find((t) => t.tableName === table);
}

export function findViewFull(
  schemas: MetadataSchemaFull[],
  schema: string,
  viewName: string
): MetadataView | undefined {
  const s = schemas.find(
    (x) => x.schemaName === schema || x.schemaName.toLowerCase() === schema.toLowerCase()
  );
  return s?.views.find(
    (v) => v.viewName === viewName || v.viewName.toLowerCase() === viewName.toLowerCase()
  );
}

/** True se `schema.name` for uma view catalogada (não uma tabela base). */
export function isRelationMetadataView(
  schemas: MetadataSchemaFull[],
  schema: string,
  relationName: string
): boolean {
  return findViewFull(schemas, schema, relationName) !== undefined;
}

export function primaryKeyColumnNames(t: MetadataTableFull): string[] {
  const pkIdx = t.indexes.find((i) => i.primary && i.columnNames.length > 0);
  if (pkIdx?.columnNames?.length) {
    return pkIdx.columnNames;
  }
  const pkCon = t.constraints.find(
    (c) => c.constraintType === "PRIMARY KEY" && c.columnNames.length > 0
  );
  return pkCon?.columnNames ?? [];
}

/** Correspondência entre nome da coluna no resultado e linha da metadata. */
export function findMetaColumnForResultColumn(
  columns: MetadataColumn[],
  resultColumn: string
): MetadataColumn | undefined {
  return columns.find(
    (c) =>
      c.columnName === resultColumn || c.columnName.toLowerCase() === resultColumn.toLowerCase()
  );
}

/** PK, identity e colunas geradas não são editáveis na grelha; permissão é validada no servidor. */
export function isGridColumnReadOnly(meta: MetadataColumn): boolean {
  if (meta.isPrimaryKey) {
    return true;
  }
  if (meta.isIdentity === true) {
    return true;
  }
  if (meta.isGenerated === true) {
    return true;
  }
  return false;
}

/** Objeto inicial para insert (chaves alinhadas ao JSON esperado pela API). */
export function buildInsertDefaults(columns: MetadataColumn[]): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const c of columns) {
    o[c.columnName] = c.isNullable ? null : "";
  }
  return o;
}

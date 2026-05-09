import { FieldDef, Pool, QueryResult } from "pg";

import { AppEnv } from "../../config/env";
import {
  CreateTableInput,
  InsertRowInput,
  MetadataConstraint,
  MetadataEnumType,
  MetadataForeignKey,
  MetadataFunction,
  MetadataIndex,
  MetadataSchema,
  MetadataSchemaFull,
  MetadataTableFull,
  MetadataTreeFull,
  MetadataTrigger,
  MetadataView,
  MetadataViewColumn,
  ImportChunkResult,
  PagedQueryExecutionResult,
  QueryExecutionResult,
  ResolvedSqlConnectionInput,
  TableColumnMeta,
  SqlConnectionInput,
  SqlTemplatesKind,
  SqlTemplatesResult,
  UpdateRowInput
} from "./editor.types";

type PoolKey = string;

/** Nó interno ao montar `MetadataSchemaFull` (mapa por schema). */
type MetadataSchemaAccumulator = {
  schemaName: string;
  tableMap: Map<string, MetadataTableFull>;
  viewMap: Map<string, MetadataView>;
  functions: MetadataFunction[];
  enums: MetadataEnumType[];
};

export class EditorRepository {
  private readonly pools = new Map<PoolKey, Pool>();

  constructor(private readonly env: AppEnv) {}

  /** Conexão descartável para testes (não usa o cache de pools). */
  async probeConnection(connection: ResolvedSqlConnectionInput): Promise<void> {
    const timeoutMs = Math.min(this.env.CONNECTION_TEST_TIMEOUT_MS, this.env.QUERY_TIMEOUT_MS);
    const pool = new Pool({
      host: connection.host,
      port: connection.port,
      user: connection.user,
      password: connection.password,
      database: connection.database,
      max: 1,
      idleTimeoutMillis: 100,
      connectionTimeoutMillis: timeoutMs
    });
    const client = await pool.connect();
    try {
      await client.query(`SET statement_timeout = ${timeoutMs}`);
      await client.query("SELECT 1");
    } finally {
      client.release();
      await pool.end();
    }
  }

  async execute(sql: string, connection?: SqlConnectionInput): Promise<QueryExecutionResult> {
    const pool = this.getPool(connection);
    const startedAt = Date.now();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");
      await client.query(`SET LOCAL statement_timeout = ${this.env.QUERY_TIMEOUT_MS}`);
      const queryResult: QueryResult<Record<string, unknown>> = await client.query(sql);
      await client.query("COMMIT");

      const durationMs = Date.now() - startedAt;
      const hasRows = queryResult.rows.length > 0;
      return {
        columns: hasRows
          ? queryResult.fields.map((field: FieldDef) => field.name)
          : ["command", "rowCount", "durationMs"],
        rows: hasRows
          ? queryResult.rows
          : [
              {
                command: queryResult.command,
                rowCount: queryResult.rowCount ?? 0,
                durationMs
              }
            ],
        rowCount: queryResult.rowCount ?? 0,
        command: queryResult.command,
        durationMs
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async executePaged(
    innerSql: string,
    connection: SqlConnectionInput | undefined,
    options: {
      page: number;
      pageSize: number;
      sort: Array<{ column: string; direction: "asc" | "desc" }>;
      countMode: "exact" | "skip";
    }
  ): Promise<PagedQueryExecutionResult> {
    const pool = this.getPool(connection);
    const startedAt = Date.now();
    const client = await pool.connect();
    const offset = (options.page - 1) * options.pageSize;
    const orderByClause =
      options.sort.length > 0
        ? options.sort
            .map(
              (s) =>
                `${this.quoteIdentifier(s.column)} ${s.direction.toUpperCase() === "DESC" ? "DESC" : "ASC"}`
            )
            .join(", ")
        : "1";
    const wrappedList = `SELECT * FROM (\n${innerSql}\n) AS "_dockgres_inner"\nORDER BY ${orderByClause}\nLIMIT $1 OFFSET $2`;

    try {
      await client.query("BEGIN");
      await client.query(`SET LOCAL statement_timeout = ${this.env.QUERY_TIMEOUT_MS}`);

      let total: number | null = null;
      if (options.countMode === "exact") {
        const countSql = `SELECT COUNT(*)::bigint AS c FROM (\n${innerSql}\n) AS "_dockgres_cnt"`;
        const countRes = await client.query<{ c: string }>(countSql);
        total = Number(countRes.rows[0]?.c ?? 0);
      }

      const pageRes = await client.query<Record<string, unknown>>(wrappedList, [
        options.pageSize,
        offset
      ]);
      await client.query("COMMIT");

      const durationMs = Date.now() - startedAt;
      const hasRows = pageRes.rows.length > 0;
      const columns = hasRows
        ? pageRes.fields.map((field: FieldDef) => field.name)
        : await this.describeSelectableColumns(client, innerSql);

      return {
        columns: columns.length ? columns : ["—"],
        rows: hasRows ? pageRes.rows : [],
        rowCount: pageRes.rows.length,
        command: "SELECT",
        durationMs,
        page: options.page,
        pageSize: options.pageSize,
        total
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async describeSelectableColumns(
    client: import("pg").PoolClient,
    innerSql: string
  ): Promise<string[]> {
    const zero = await client.query<Record<string, unknown>>(
      `SELECT * FROM (\n${innerSql}\n) AS "_dockgres_z" LIMIT 0`
    );
    return zero.fields.map((f: FieldDef) => f.name);
  }

  async *exportCsvLines(
    innerSql: string,
    connection: SqlConnectionInput | undefined,
    columnFilter: string[] | undefined,
    chunkSize: number
): AsyncGenerator<string> {
    const pool = this.getPool(connection);
    const client = await pool.connect();
    const columns = await this.getExportColumnNames(client, innerSql, columnFilter);
    yield `${columns.map((c) => this.escapeCsvField(c)).join(",")}\n`;
    let offset = 0;
    try {
      await client.query(`SET statement_timeout = ${this.env.QUERY_TIMEOUT_MS}`);
      while (true) {
        const projection = columns.map((c) => this.quoteIdentifier(c)).join(", ");
        const sql = `SELECT ${projection} FROM (\n${innerSql}\n) AS "_dockgres_ex"\nORDER BY 1\nLIMIT $1 OFFSET $2`;
        const res = await client.query<Record<string, unknown>>(sql, [chunkSize, offset]);
        if (res.rows.length === 0) {
          break;
        }
        for (const row of res.rows) {
          const line = columns.map((col) => this.escapeCsvField(row[col])).join(",");
          yield `${line}\n`;
        }
        offset += res.rows.length;
        if (res.rows.length < chunkSize) {
          break;
        }
      }
    } finally {
      client.release();
    }
  }

  async *exportJsonRows(
    innerSql: string,
    connection: SqlConnectionInput | undefined,
    columnFilter: string[] | undefined,
    chunkSize: number
  ): AsyncGenerator<string> {
    const pool = this.getPool(connection);
    const client = await pool.connect();
    const columns = await this.getExportColumnNames(client, innerSql, columnFilter);
    yield "[";
    let first = true;
    let offset = 0;
    try {
      await client.query(`SET statement_timeout = ${this.env.QUERY_TIMEOUT_MS}`);
      while (true) {
        const projection = columns.map((c) => this.quoteIdentifier(c)).join(", ");
        const sql = `SELECT ${projection} FROM (\n${innerSql}\n) AS "_dockgres_ex"\nORDER BY 1\nLIMIT $1 OFFSET $2`;
        const res = await client.query<Record<string, unknown>>(sql, [chunkSize, offset]);
        if (res.rows.length === 0) {
          break;
        }
        for (const row of res.rows) {
          const slice: Record<string, unknown> = {};
          for (const col of columns) {
            slice[col] = row[col];
          }
          const chunk = JSON.stringify(slice);
          if (!first) {
            yield ",";
          }
          yield chunk;
          first = false;
        }
        offset += res.rows.length;
        if (res.rows.length < chunkSize) {
          break;
        }
      }
    } finally {
      client.release();
    }
    yield "]";
  }

  private async getExportColumnNames(
    client: import("pg").PoolClient,
    innerSql: string,
    columnFilter: string[] | undefined
  ): Promise<string[]> {
    const base = await this.describeSelectableColumns(client, innerSql);
    if (!columnFilter?.length) {
      return base;
    }
    const set = new Set(base);
    for (const c of columnFilter) {
      if (!set.has(c)) {
        throw new Error(`Coluna desconhecida no resultado: ${c}`);
      }
    }
    return columnFilter;
  }

  private escapeCsvField(value: unknown): string {
    if (value === null || value === undefined) {
      return "";
    }
    if (typeof value === "object") {
      const s = JSON.stringify(value);
      return this.quoteCsv(s);
    }
    const s = String(value);
    return this.quoteCsv(s);
  }

  private quoteCsv(s: string): string {
    if (/[",\n\r]/.test(s)) {
      return `"${s.replaceAll('"', '""')}"`;
    }
    return s;
  }

  async getTableColumnsForImport(
    schema: string,
    table: string,
    connection?: SqlConnectionInput
  ): Promise<TableColumnMeta[]> {
    const pool = this.getPool(connection);
    const res = await pool.query<{
      column_name: string;
      data_type: string;
      is_nullable: string;
      is_identity: string;
      is_generated: string | null;
      column_default: string | null;
    }>(
      `
      SELECT column_name, data_type, is_nullable, is_identity,
             COALESCE(is_generated, 'NEVER') AS is_generated,
             column_default
      FROM information_schema.columns
      WHERE table_schema = $1 AND table_name = $2
      ORDER BY ordinal_position;
    `,
      [schema, table]
    );

    if (res.rows.length === 0) {
      throw new Error(`Tabela não encontrada: ${schema}.${table}`);
    }

    return res.rows.map((r) => {
      const def = r.column_default ?? "";
      const identityOrGen =
        r.is_identity === "YES" || (r.is_generated != null && r.is_generated !== "NEVER");
      const serialDefault = def.includes("nextval(");
      const insertable = !identityOrGen && !serialDefault;
      return {
        columnName: r.column_name,
        dataType: r.data_type,
        isNullable: r.is_nullable === "YES",
        insertable
      };
    });
  }

  async importRowsChunk(
    schema: string,
    table: string,
    rows: Record<string, unknown>[],
    connection: SqlConnectionInput | undefined,
    chunkIndex: number,
    rowOffsetBase: number
  ): Promise<ImportChunkResult> {
    const meta = await this.getTableColumnsForImport(schema, table, connection);
    const insertable = meta.filter((m) => m.insertable);
    const insertableNames = new Set(insertable.map((m) => m.columnName));
    const allNames = new Set(meta.map((m) => m.columnName));

    const errors: Array<{ rowIndex: number; message: string }> = [];
    let inserted = 0;
    const pool = this.getPool(connection);
    const client = await pool.connect();

    try {
      await client.query("BEGIN");
      await client.query(`SET LOCAL statement_timeout = ${this.env.QUERY_TIMEOUT_MS}`);

      for (let i = 0; i < rows.length; i++) {
        const raw = rows[i]!;
        const absRow = rowOffsetBase + i;
        const keys = Object.keys(raw).filter((k) => allNames.has(k));
        if (keys.length === 0) {
          errors.push({
            rowIndex: absRow,
            message: "Nenhuma coluna reconhecida na linha."
          });
          continue;
        }
        const filteredKeys = keys.filter((k) => insertableNames.has(k));
        if (filteredKeys.length === 0) {
          errors.push({
            rowIndex: absRow,
            message: "Sem colunas inseríveis (identity/generated apenas)."
          });
          continue;
        }

        const values: Record<string, unknown> = {};
        try {
          for (const key of filteredKeys) {
            const colMeta = meta.find((m) => m.columnName === key)!;
            values[key] = this.coerceImportValue(raw[key], colMeta);
          }
        } catch (e) {
          errors.push({
            rowIndex: absRow,
            message: e instanceof Error ? e.message : "Valor inválido."
          });
          continue;
        }

        const cols = Object.keys(values);
        const vals = cols.map((c) => values[c]);
        const ph = vals.map((_, idx) => `$${idx + 1}`).join(", ");
        const insertSql = `
          INSERT INTO ${this.quoteIdentifier(schema)}.${this.quoteIdentifier(table)}
          (${cols.map((c) => this.quoteIdentifier(c)).join(", ")})
          VALUES (${ph})
        `;
        try {
          await client.query(insertSql, vals);
          inserted += 1;
        } catch (e) {
          errors.push({
            rowIndex: absRow,
            message: e instanceof Error ? e.message : "Erro no insert."
          });
        }
      }

      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }

    return { inserted, chunkIndex, errors };
  }

  private coerceImportValue(value: unknown, col: TableColumnMeta): unknown {
    if (value === null || value === "") {
      if (!col.isNullable) {
        throw new Error(`Coluna ${col.columnName} não aceita vazio.`);
      }
      return null;
    }

    const dt = col.dataType.toLowerCase();

    if (dt.includes("json")) {
      if (typeof value === "string") {
        return JSON.parse(value);
      }
      return value;
    }

    if (dt === "boolean") {
      if (typeof value === "boolean") {
        return value;
      }
      const s = String(value).toLowerCase();
      if (s === "true" || s === "t" || s === "1") {
        return true;
      }
      if (s === "false" || s === "f" || s === "0") {
        return false;
      }
      throw new Error(`Boolean inválido em ${col.columnName}`);
    }

    if (
      dt.includes("int") ||
      dt === "numeric" ||
      dt === "real" ||
      dt === "double precision" ||
      dt === "smallint" ||
      dt === "bigint"
    ) {
      if (typeof value === "number" && !Number.isNaN(value)) {
        return value;
      }
      const n = Number(String(value).replace(",", "."));
      if (Number.isNaN(n)) {
        throw new Error(`Número inválido em ${col.columnName}`);
      }
      return n;
    }

    if (dt.includes("timestamp") || dt === "date") {
      return String(value);
    }

    if (dt === "uuid") {
      return String(value);
    }

    return String(value);
  }

  async validate(sql: string, connection?: SqlConnectionInput): Promise<void> {
    const pool = this.getPool(connection);
    const client = await pool.connect();

    try {
      await client.query("BEGIN");
      await client.query(`SET LOCAL statement_timeout = ${this.env.QUERY_TIMEOUT_MS}`);
      await client.query(sql);
      await client.query("ROLLBACK");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async getMetadataTree(connection?: SqlConnectionInput): Promise<MetadataSchema[]> {
    const pool = this.getPool(connection);
    const query = `
      SELECT
        c.table_schema AS "schemaName",
        c.table_name AS "tableName",
        c.column_name AS "columnName",
        c.data_type AS "dataType",
        c.is_nullable AS "isNullable",
        EXISTS (
          SELECT 1
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
          WHERE tc.constraint_type = 'PRIMARY KEY'
            AND tc.table_schema = c.table_schema
            AND tc.table_name = c.table_name
            AND kcu.column_name = c.column_name
        ) AS "isPrimaryKey"
      FROM information_schema.columns c
      WHERE c.table_schema NOT IN ('information_schema', 'pg_catalog')
      ORDER BY c.table_schema, c.table_name, c.ordinal_position;
    `;

    const result = await pool.query(query);
    type ColumnNode = {
      columnName: string;
      dataType: string;
      isNullable: boolean;
      isPrimaryKey: boolean;
    };
    type TableNode = { tableName: string; columns: ColumnNode[] };
    const schemaMap = new Map<string, { schemaName: string; tableMap: Map<string, TableNode> }>();

    for (const row of result.rows) {
      const schemaName = String(row.schemaName);
      const tableName = String(row.tableName);
      const schemaNode =
        schemaMap.get(schemaName) ??
        (() => {
          const created = { schemaName, tableMap: new Map() };
          schemaMap.set(schemaName, created);
          return created;
        })();

      const tableNode =
        schemaNode.tableMap.get(tableName) ??
        (() => {
          const created = { tableName, columns: [] };
          schemaNode.tableMap.set(tableName, created);
          return created;
        })();

      tableNode.columns.push({
        columnName: String(row.columnName),
        dataType: String(row.dataType),
        isNullable: String(row.isNullable) === "YES",
        isPrimaryKey: Boolean(row.isPrimaryKey)
      });
    }

    return [...schemaMap.values()].map((schemaNode) => ({
      schemaName: schemaNode.schemaName,
      tables: [...schemaNode.tableMap.values()]
    }));
  }

  async getMetadataTreeFull(
    connection?: SqlConnectionInput,
    sectionsRaw?: string
  ): Promise<MetadataTreeFull> {
    const pool = this.getPool(connection);
    const client = await pool.connect();
    const parsedSections = EditorRepository.parseMetadataSections(sectionsRaw);

    try {
      await client.query(`SET statement_timeout = ${this.env.QUERY_TIMEOUT_MS}`);

      const loadTables = EditorRepository.shouldLoadTables(parsedSections);
      const loadViews = EditorRepository.shouldLoad(parsedSections, "views");
      const loadFunctions = EditorRepository.shouldLoad(parsedSections, "functions");
      const loadEnums = EditorRepository.shouldLoad(parsedSections, "enums");
      const loadIndexes = EditorRepository.shouldLoad(parsedSections, "indexes");
      const loadConstraints = EditorRepository.shouldLoad(parsedSections, "constraints");
      const loadForeignKeys = EditorRepository.shouldLoad(parsedSections, "foreignKeys");
      const loadTriggers = EditorRepository.shouldLoad(parsedSections, "triggers");

      const schemaMap = new Map<string, MetadataSchemaAccumulator>();

      const ensureSchema = (schemaName: string): MetadataSchemaAccumulator => {
        const existing = schemaMap.get(schemaName);
        if (existing) {
          return existing;
        }
        const created: MetadataSchemaAccumulator = {
          schemaName,
          tableMap: new Map<string, MetadataTableFull>(),
          viewMap: new Map<string, MetadataView>(),
          functions: [],
          enums: []
        };
        schemaMap.set(schemaName, created);
        return created;
      };

      if (loadTables) {
        await this.fillBaseTablesAndColumns(client, ensureSchema);
      }

      if (loadViews) {
        await this.fillViews(client, ensureSchema);
      }

      if (loadFunctions) {
        await this.fillFunctions(client, ensureSchema);
      }

      if (loadEnums) {
        await this.fillEnums(client, ensureSchema);
      }

      if (loadIndexes) {
        await this.mergeIndexes(client, ensureSchema);
      }

      if (loadConstraints) {
        await this.mergeTableConstraints(client, ensureSchema);
      }

      if (loadForeignKeys) {
        await this.mergeForeignKeys(client, ensureSchema);
      }

      if (loadTriggers) {
        await this.mergeTriggers(client, ensureSchema);
      }

      const schemas: MetadataSchemaFull[] = [...schemaMap.values()]
        .sort((a, b) => a.schemaName.localeCompare(b.schemaName))
        .map((node) => ({
          schemaName: node.schemaName,
          tables: [...node.tableMap.values()].sort((x, y) => x.tableName.localeCompare(y.tableName)),
          views: [...node.viewMap.values()].sort((x, y) => x.viewName.localeCompare(y.viewName)),
          functions: node.functions.sort((x, y) => x.functionName.localeCompare(y.functionName)),
          enums: node.enums.sort((x, y) => x.typeName.localeCompare(y.typeName))
        }));

      return { version: 1, schemas };
    } finally {
      client.release();
    }
  }

  async getSqlTemplates(
    schema: string,
    objectName: string,
    kind: SqlTemplatesKind,
    connection?: SqlConnectionInput,
    rowLimit = 1000
  ): Promise<SqlTemplatesResult> {
    const pool = this.getPool(connection);
    const client = await pool.connect();

    try {
      await client.query(`SET statement_timeout = ${this.env.QUERY_TIMEOUT_MS}`);

      const colsRes = await client.query<{
        column_name: string;
        is_nullable: string;
        column_default: string | null;
        is_identity: string;
        is_generated: string | null;
      }>(
        `
        SELECT column_name, is_nullable, column_default, is_identity,
               COALESCE(is_generated, 'NEVER') AS is_generated
        FROM information_schema.columns
        WHERE table_schema = $1 AND table_name = $2
        ORDER BY ordinal_position;
      `,
        [schema, objectName]
      );

      if (colsRes.rows.length === 0) {
        throw new Error(`Objeto não encontrado: ${schema}.${objectName}`);
      }

      const pkRes = await client.query<{ column_name: string }>(
        `
        SELECT kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_schema = kcu.constraint_schema
          AND tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        WHERE tc.table_schema = $1
          AND tc.table_name = $2
          AND tc.constraint_type = 'PRIMARY KEY'
        ORDER BY kcu.ordinal_position;
      `,
        [schema, objectName]
      );
      const pkColumns = pkRes.rows.map((r) => r.column_name);

      const qSchema = this.quoteIdentifier(schema);
      const qTable = this.quoteIdentifier(objectName);
      const qualified = `${qSchema}.${qTable}`;

      const selectSql = `SELECT * FROM ${qualified} LIMIT ${Math.min(Math.max(1, rowLimit), 1_000_000)};`;

      if (kind === "view") {
        return {
          select: selectSql,
          insert: null,
          update: null,
          delete: null
        };
      }

      const insertable = colsRes.rows.filter((row) => {
        if (row.is_identity === "YES") return false;
        if (row.is_generated && row.is_generated !== "NEVER") return false;
        const def = row.column_default ?? "";
        if (def.includes("nextval(")) return false;
        return true;
      });

      const colList = colsRes.rows.map((r) => this.quoteIdentifier(r.column_name)).join(", ");
      const placeholders = insertable.map((_, i) => `$${i + 1}`).join(", ");
      const insertCols = insertable.map((r) => this.quoteIdentifier(r.column_name)).join(", ");
      const insertSql =
        insertable.length > 0
          ? `INSERT INTO ${qualified} (${insertCols})\nVALUES (${placeholders});`
          : `INSERT INTO ${qualified}\nDEFAULT VALUES;`;

      let updateSql: string;
      let deleteSql: string;
      if (pkColumns.length > 0) {
        const nonPk = colsRes.rows.filter((r) => !pkColumns.includes(r.column_name));
        const setParts = nonPk.map(
          (r, i) => `${this.quoteIdentifier(r.column_name)} = $${i + 1}`
        );
        const pkPlaceStart = setParts.length + 1;
        const wherePk = pkColumns
          .map((pk, i) => `${this.quoteIdentifier(pk)} = $${pkPlaceStart + i}`)
          .join(" AND ");
        updateSql =
          setParts.length > 0
            ? `UPDATE ${qualified}\nSET ${setParts.join(", ")}\nWHERE ${wherePk};`
            : `-- Sem colunas não-PK para atualizar\nUPDATE ${qualified}\nSET /* colunas */\nWHERE ${wherePk};`;

        deleteSql = `DELETE FROM ${qualified}\nWHERE ${pkColumns.map((pk) => `${this.quoteIdentifier(pk)} = /* valor */`).join(" AND ")};`;
      } else {
        updateSql = `UPDATE ${qualified}\nSET /* coluna */ = /* valor */\nWHERE /* definir filtro */;`;
        deleteSql = `DELETE FROM ${qualified}\nWHERE /* definir filtro */;`;
      }

      return {
        select: selectSql,
        insert: insertSql,
        update: updateSql,
        delete: deleteSql
      };
    } finally {
      client.release();
    }
  }

  private static parseMetadataSections(raw?: string): Set<string> | null {
    if (raw === undefined || raw.trim() === "") {
      return null;
    }
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length ? new Set(parts) : null;
  }

  private static shouldLoad(parsed: Set<string> | null, key: string): boolean {
    if (!parsed) {
      return true;
    }
    return parsed.has(key);
  }

  /** Base tables + colunas (necessário para índices/constraints/FKs/triggers anexados à tabela). */
  private static shouldLoadTables(parsed: Set<string> | null): boolean {
    if (!parsed) {
      return true;
    }
    const tableRelated = ["tables", "indexes", "constraints", "foreignKeys", "triggers"];
    return tableRelated.some((k) => parsed.has(k));
  }

  private async fillBaseTablesAndColumns(
    client: import("pg").PoolClient,
    ensureSchema: (schemaName: string) => MetadataSchemaAccumulator
  ): Promise<void> {
    const result = await client.query<{
      schemaName: string;
      tableName: string;
      columnName: string;
      dataType: string;
      udtSchema: string;
      udtName: string;
      enumLabels: string[] | null;
      isNullable: string;
      isPrimaryKey: boolean;
      isIdentity: string;
      isGenerated: string;
    }>(
      `
      SELECT
        c.table_schema AS "schemaName",
        c.table_name AS "tableName",
        c.column_name AS "columnName",
        c.data_type AS "dataType",
        c.udt_schema AS "udtSchema",
        c.udt_name AS "udtName",
        (
          SELECT array_agg(e.enumlabel ORDER BY e.enumsortorder)::text[]
          FROM pg_type pt
          JOIN pg_namespace ns ON ns.oid = pt.typnamespace
          JOIN pg_enum e ON e.enumtypid = pt.oid
          WHERE ns.nspname = c.udt_schema
            AND pt.typname = c.udt_name
            AND pt.typtype = 'e'
        ) AS "enumLabels",
        c.is_nullable AS "isNullable",
        EXISTS (
          SELECT 1
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
            AND tc.constraint_schema = kcu.constraint_schema
          WHERE tc.constraint_type = 'PRIMARY KEY'
            AND tc.table_schema = c.table_schema
            AND tc.table_name = c.table_name
            AND kcu.column_name = c.column_name
        ) AS "isPrimaryKey",
        c.is_identity AS "isIdentity",
        COALESCE(c.is_generated, 'NEVER') AS "isGenerated"
      FROM information_schema.columns c
      INNER JOIN information_schema.tables t
        ON c.table_schema = t.table_schema AND c.table_name = t.table_name
      WHERE c.table_schema NOT IN ('information_schema', 'pg_catalog')
        AND t.table_type = 'BASE TABLE'
      ORDER BY c.table_schema, c.table_name, c.ordinal_position;
    `
    );

    for (const row of result.rows) {
      const schemaNode = ensureSchema(String(row.schemaName));
      const tableName = String(row.tableName);
      let tableNode = schemaNode.tableMap.get(tableName);
      if (!tableNode) {
        tableNode = {
          tableName,
          columns: [],
          indexes: [],
          constraints: [],
          foreignKeys: [],
          triggers: []
        };
        schemaNode.tableMap.set(tableName, tableNode);
      }
      const isGen = String(row.isGenerated);
      const enumLabels =
        Array.isArray(row.enumLabels) && row.enumLabels.length > 0 ? row.enumLabels : undefined;
      tableNode.columns.push({
        columnName: String(row.columnName),
        dataType: String(row.dataType),
        isNullable: String(row.isNullable) === "YES",
        isPrimaryKey: Boolean(row.isPrimaryKey),
        isIdentity: String(row.isIdentity) === "YES",
        isGenerated: isGen !== "NEVER",
        udtSchema: String(row.udtSchema),
        udtName: String(row.udtName),
        ...(enumLabels ? { enumLabels } : {})
      });
    }
  }

  private async fillViews(
    client: import("pg").PoolClient,
    ensureSchema: (schemaName: string) => MetadataSchemaAccumulator
  ): Promise<void> {
    const result = await client.query<{
      schemaName: string;
      viewName: string;
      columnName: string;
      dataType: string;
      isNullable: string;
    }>(
      `
      SELECT
        v.table_schema AS "schemaName",
        v.table_name AS "viewName",
        c.column_name AS "columnName",
        c.data_type AS "dataType",
        c.is_nullable AS "isNullable"
      FROM information_schema.views v
      JOIN information_schema.columns c
        ON c.table_schema = v.table_schema AND c.table_name = v.table_name
      WHERE v.table_schema NOT IN ('information_schema', 'pg_catalog')
      ORDER BY v.table_schema, v.table_name, c.ordinal_position;
    `
    );

    for (const row of result.rows) {
      const schemaNode = ensureSchema(String(row.schemaName));
      const viewName = String(row.viewName);
      let viewNode = schemaNode.viewMap.get(viewName);
      if (!viewNode) {
        viewNode = { viewName, columns: [] };
        schemaNode.viewMap.set(viewName, viewNode);
      }
      const col: MetadataViewColumn = {
        columnName: String(row.columnName),
        dataType: String(row.dataType),
        isNullable: String(row.isNullable) === "YES"
      };
      viewNode.columns.push(col);
    }
  }

  private async fillFunctions(
    client: import("pg").PoolClient,
    ensureSchema: (schemaName: string) => MetadataSchemaAccumulator
  ): Promise<void> {
    const result = await client.query<{
      schemaName: string;
      functionName: string;
      identityArgs: string;
      resultType: string;
    }>(
      `
      SELECT
        n.nspname AS "schemaName",
        p.proname AS "functionName",
        pg_catalog.pg_get_function_identity_arguments(p.oid) AS "identityArgs",
        pg_catalog.format_type(p.prorettype, NULL) AS "resultType"
      FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
        AND p.prokind = 'f'
      ORDER BY n.nspname, p.proname, "identityArgs";
    `
    );

    const bySchema = new Map<string, MetadataFunction[]>();
    for (const row of result.rows) {
      const sn = String(row.schemaName);
      const list = bySchema.get(sn) ?? [];
      list.push({
        functionName: String(row.functionName),
        identityArgs: row.identityArgs ?? "",
        resultType: String(row.resultType ?? "")
      });
      bySchema.set(sn, list);
    }
    for (const [schemaName, fns] of bySchema) {
      ensureSchema(schemaName).functions.push(...fns);
    }
  }

  private async fillEnums(
    client: import("pg").PoolClient,
    ensureSchema: (schemaName: string) => MetadataSchemaAccumulator
  ): Promise<void> {
    const result = await client.query<{
      schemaName: string;
      typeName: string;
      labels: string[] | null;
    }>(
      `
      SELECT
        n.nspname AS "schemaName",
        t.typname AS "typeName",
        array_agg(e.enumlabel ORDER BY e.enumsortorder)::text[] AS "labels"
      FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      JOIN pg_enum e ON e.enumtypid = t.oid
      WHERE t.typtype = 'e'
        AND n.nspname NOT IN ('pg_catalog', 'information_schema')
      GROUP BY n.nspname, t.typname
      ORDER BY n.nspname, t.typname;
    `
    );

    for (const row of result.rows) {
      const labels = Array.isArray(row.labels) ? row.labels : [];
      ensureSchema(String(row.schemaName)).enums.push({
        typeName: String(row.typeName),
        labels
      });
    }
  }

  private async mergeIndexes(
    client: import("pg").PoolClient,
    ensureSchema: (schemaName: string) => MetadataSchemaAccumulator
  ): Promise<void> {
    const result = await client.query<{
      schemaName: string;
      tableName: string;
      indexName: string;
      isUnique: boolean;
      isPrimary: boolean;
      columnNames: string[] | null;
    }>(
      `
      SELECT
        ns.nspname AS "schemaName",
        tbl.relname AS "tableName",
        idx.relname AS "indexName",
        ix.indisunique AS "isUnique",
        ix.indisprimary AS "isPrimary",
        array_agg(att.attname ORDER BY ord.n) FILTER (WHERE att.attname IS NOT NULL) AS "columnNames"
      FROM pg_index ix
      JOIN pg_class tbl ON tbl.oid = ix.indrelid
      JOIN pg_class idx ON idx.oid = ix.indexrelid
      JOIN pg_namespace ns ON ns.oid = tbl.relnamespace
      LEFT JOIN LATERAL unnest(ix.indkey::smallint[]) WITH ORDINALITY AS ord(attnum, n) ON true
      LEFT JOIN pg_attribute att
        ON att.attrelid = tbl.oid AND att.attnum = ord.attnum AND NOT att.attisdropped
      WHERE ns.nspname NOT IN ('pg_catalog', 'information_schema')
        AND tbl.relkind = 'r'
      GROUP BY ns.nspname, tbl.relname, idx.relname, ix.indisunique, ix.indisprimary;
    `
    );

    for (const row of result.rows) {
      const schemaNode = ensureSchema(String(row.schemaName));
      const tableName = String(row.tableName);
      let tableNode = schemaNode.tableMap.get(tableName);
      if (!tableNode) {
        tableNode = {
          tableName,
          columns: [],
          indexes: [],
          constraints: [],
          foreignKeys: [],
          triggers: []
        };
        schemaNode.tableMap.set(tableName, tableNode);
      }
      const idx: MetadataIndex = {
        indexName: String(row.indexName),
        unique: Boolean(row.isUnique),
        primary: Boolean(row.isPrimary),
        columnNames: Array.isArray(row.columnNames) ? row.columnNames.filter(Boolean) : []
      };
      tableNode.indexes.push(idx);
    }
  }

  private async mergeTableConstraints(
    client: import("pg").PoolClient,
    ensureSchema: (schemaName: string) => MetadataSchemaAccumulator
  ): Promise<void> {
    const result = await client.query<{
      schemaName: string;
      tableName: string;
      constraintName: string;
      constraintType: string;
      columnNames: string[] | null;
    }>(
      `
      SELECT
        rel_ns.nspname AS "schemaName",
        rel.relname AS "tableName",
        con.conname AS "constraintName",
        CASE con.contype
          WHEN 'p' THEN 'PRIMARY KEY'
          WHEN 'u' THEN 'UNIQUE'
          WHEN 'c' THEN 'CHECK'
        END AS "constraintType",
        CASE
          WHEN con.contype = 'c' THEN ARRAY[]::text[]
          ELSE COALESCE(
            array_agg(att.attname ORDER BY ord.n) FILTER (WHERE att.attname IS NOT NULL),
            ARRAY[]::text[]
          )
        END AS "columnNames"
      FROM pg_constraint con
      JOIN pg_class rel ON rel.oid = con.conrelid
      JOIN pg_namespace rel_ns ON rel_ns.oid = rel.relnamespace
      LEFT JOIN LATERAL unnest(con.conkey::smallint[]) WITH ORDINALITY AS ord(attnum, n) ON con.contype IN ('p', 'u')
      LEFT JOIN pg_attribute att
        ON att.attrelid = con.conrelid AND att.attnum = ord.attnum AND NOT att.attisdropped
      WHERE rel_ns.nspname NOT IN ('pg_catalog', 'information_schema')
        AND con.contype IN ('p', 'u', 'c')
      GROUP BY con.oid, rel_ns.nspname, rel.relname, con.conname, con.contype;
    `
    );

    for (const row of result.rows) {
      const schemaNode = ensureSchema(String(row.schemaName));
      const tableName = String(row.tableName);
      let tableNode = schemaNode.tableMap.get(tableName);
      if (!tableNode) {
        tableNode = {
          tableName,
          columns: [],
          indexes: [],
          constraints: [],
          foreignKeys: [],
          triggers: []
        };
        schemaNode.tableMap.set(tableName, tableNode);
      }
      const c: MetadataConstraint = {
        constraintName: String(row.constraintName),
        constraintType: String(row.constraintType),
        columnNames: Array.isArray(row.columnNames) ? row.columnNames.filter(Boolean) : []
      };
      tableNode.constraints.push(c);
    }
  }

  private async mergeForeignKeys(
    client: import("pg").PoolClient,
    ensureSchema: (schemaName: string) => MetadataSchemaAccumulator
  ): Promise<void> {
    const result = await client.query<{
      schemaName: string;
      tableName: string;
      constraintName: string;
      columnNames: string[] | null;
      referencedSchema: string;
      referencedTable: string;
      referencedColumns: string[] | null;
    }>(
      `
      SELECT
        src_ns.nspname AS "schemaName",
        src.relname AS "tableName",
        con.conname AS "constraintName",
        array_agg(src_att.attname ORDER BY pair.ord) AS "columnNames",
        tgt_ns.nspname AS "referencedSchema",
        tgt.relname AS "referencedTable",
        array_agg(ref_att.attname ORDER BY pair.ord) AS "referencedColumns"
      FROM pg_constraint con
      JOIN pg_class src ON src.oid = con.conrelid
      JOIN pg_namespace src_ns ON src_ns.oid = src.relnamespace
      JOIN pg_class tgt ON tgt.oid = con.confrelid
      JOIN pg_namespace tgt_ns ON tgt_ns.oid = tgt.relnamespace
      JOIN LATERAL unnest(con.conkey::smallint[], con.confkey::smallint[])
        WITH ORDINALITY AS pair(src_attnum, tgt_attnum, ord) ON TRUE
      JOIN pg_attribute src_att
        ON src_att.attrelid = src.oid AND src_att.attnum = pair.src_attnum AND NOT src_att.attisdropped
      JOIN pg_attribute ref_att
        ON ref_att.attrelid = tgt.oid AND ref_att.attnum = pair.tgt_attnum AND NOT ref_att.attisdropped
      WHERE con.contype = 'f'
        AND src_ns.nspname NOT IN ('pg_catalog', 'information_schema')
      GROUP BY con.oid, src_ns.nspname, src.relname, con.conname, tgt_ns.nspname, tgt.relname;
    `
    );

    for (const row of result.rows) {
      const schemaNode = ensureSchema(String(row.schemaName));
      const tableName = String(row.tableName);
      let tableNode = schemaNode.tableMap.get(tableName);
      if (!tableNode) {
        tableNode = {
          tableName,
          columns: [],
          indexes: [],
          constraints: [],
          foreignKeys: [],
          triggers: []
        };
        schemaNode.tableMap.set(tableName, tableNode);
      }
      const fk: MetadataForeignKey = {
        constraintName: String(row.constraintName),
        columnNames: Array.isArray(row.columnNames) ? row.columnNames.filter(Boolean) : [],
        referencedSchema: String(row.referencedSchema),
        referencedTable: String(row.referencedTable),
        referencedColumns: Array.isArray(row.referencedColumns) ? row.referencedColumns.filter(Boolean) : []
      };
      tableNode.foreignKeys.push(fk);
    }
  }

  private async mergeTriggers(
    client: import("pg").PoolClient,
    ensureSchema: (schemaName: string) => MetadataSchemaAccumulator
  ): Promise<void> {
    const result = await client.query<{
      schemaName: string;
      tableName: string;
      triggerName: string;
      eventManipulation: string;
      actionTiming: string;
      actionOrientation: string;
    }>(
      `
      SELECT
        event_object_schema AS "schemaName",
        event_object_table AS "tableName",
        trigger_name AS "triggerName",
        event_manipulation AS "eventManipulation",
        action_timing AS "actionTiming",
        action_orientation AS "actionOrientation"
      FROM information_schema.triggers
      WHERE event_object_schema NOT IN ('information_schema', 'pg_catalog')
      ORDER BY event_object_schema, event_object_table, trigger_name;
    `
    );

    for (const row of result.rows) {
      const schemaNode = ensureSchema(String(row.schemaName));
      const tableName = String(row.tableName);
      let tableNode = schemaNode.tableMap.get(tableName);
      if (!tableNode) {
        tableNode = {
          tableName,
          columns: [],
          indexes: [],
          constraints: [],
          foreignKeys: [],
          triggers: []
        };
        schemaNode.tableMap.set(tableName, tableNode);
      }
      const tr: MetadataTrigger = {
        triggerName: String(row.triggerName),
        eventManipulation: String(row.eventManipulation),
        actionTiming: String(row.actionTiming),
        actionOrientation: String(row.actionOrientation)
      };
      tableNode.triggers.push(tr);
    }
  }

  async createTable(input: CreateTableInput, connection?: SqlConnectionInput): Promise<void> {
    const pool = this.getPool(connection);
    const tableIdentifier = `${this.quoteIdentifier(input.schema)}.${this.quoteIdentifier(input.table)}`;

    const pkColumns = input.columns.filter((column) => column.primaryKey).map((column) => column.name);
    const columnsSql = input.columns
      .map((column) => {
        const nullableSql = column.nullable === false || column.primaryKey ? "NOT NULL" : "";
        return `${this.quoteIdentifier(column.name)} ${column.type} ${nullableSql}`.trim();
      })
      .join(", ");

    const pkSql =
      pkColumns.length > 0
        ? `, PRIMARY KEY (${pkColumns.map((column) => this.quoteIdentifier(column)).join(", ")})`
        : "";

    await pool.query(`CREATE TABLE IF NOT EXISTS ${tableIdentifier} (${columnsSql}${pkSql})`);
  }

  async insertRow(input: InsertRowInput, connection?: SqlConnectionInput): Promise<QueryExecutionResult> {
    const pool = this.getPool(connection);
    const columns = Object.keys(input.values);
    const values = columns.map((column) => input.values[column]);
    const placeholders = values.map((_, index) => `$${index + 1}`).join(", ");

    const query = `
      INSERT INTO ${this.quoteIdentifier(input.schema)}.${this.quoteIdentifier(input.table)}
      (${columns.map((column) => this.quoteIdentifier(column)).join(", ")})
      VALUES (${placeholders})
    `;

    return this.executeWithValues(pool, query, values);
  }

  async updateRow(input: UpdateRowInput, connection?: SqlConnectionInput): Promise<QueryExecutionResult> {
    const pool = this.getPool(connection);
    const valueColumns = Object.keys(input.values);
    const whereColumns = Object.keys(input.where);

    const setSql = valueColumns
      .map((column, index) => `${this.quoteIdentifier(column)} = $${index + 1}`)
      .join(", ");
    const whereSql = whereColumns
      .map(
        (column, index) =>
          `${this.quoteIdentifier(column)} = $${valueColumns.length + index + 1}`
      )
      .join(" AND ");
    const values = [...valueColumns.map((column) => input.values[column]), ...whereColumns.map((column) => input.where[column])];

    const query = `
      UPDATE ${this.quoteIdentifier(input.schema)}.${this.quoteIdentifier(input.table)}
      SET ${setSql}
      WHERE ${whereSql}
    `;

    return this.executeWithValues(pool, query, values);
  }

  private async executeWithValues(
    pool: Pool,
    sql: string,
    values: unknown[]
  ): Promise<QueryExecutionResult> {
    const startedAt = Date.now();
    const result = await pool.query(sql, values);
    const durationMs = Date.now() - startedAt;
    return {
      columns: ["command", "rowCount", "durationMs"],
      rows: [
        {
          command: result.command,
          rowCount: result.rowCount ?? 0,
          durationMs
        }
      ],
      rowCount: result.rowCount ?? 0,
      command: result.command,
      durationMs
    };
  }

  /** Pool compartilhado por credencial (ex.: módulo de monitoramento). */
  getSharedPool(connection?: SqlConnectionInput): Pool {
    return this.getPool(connection);
  }

  private getPool(connection?: SqlConnectionInput): Pool {
    const host = connection?.host ?? this.env.PGHOST;
    const port = connection?.port ?? this.env.PGPORT;
    const user = connection?.user ?? this.env.PGUSER;
    const password = connection?.password ?? this.env.PGPASSWORD;
    const database = connection?.database ?? this.env.PGDATABASE;

    const key = this.getPoolKey(host, port, user, database);
    const existingPool = this.pools.get(key);
    if (existingPool) {
      return existingPool;
    }

    const createdPool = new Pool({
      host,
      port,
      user,
      password,
      database,
      max: 10,
      idleTimeoutMillis: 30_000
    });

    this.pools.set(key, createdPool);
    return createdPool;
  }

  private getPoolKey(host: string, port: number, user: string, database: string): string {
    return `${host}:${port}:${user}:${database}`;
  }

  private quoteIdentifier(identifier: string): string {
    return `"${identifier.replaceAll('"', '""')}"`;
  }
}

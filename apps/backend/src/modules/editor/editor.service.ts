import {
  CreateTableInput,
  ImportChunkResult,
  InsertRowInput,
  MetadataSchema,
  MetadataTreeFull,
  PagedQueryExecutionResult,
  QueryExecutionResult,
  SqlConnectionInput,
  SqlTemplatesResult,
  UpdateRowInput
} from "./editor.types";
import type {
  EditorExecutePagedInput,
  EditorExportInput,
  EditorImportInput,
  SqlTemplatesQueryInput
} from "./editor.schema";
import { EditorRepository } from "./editor.repository";
import { SettingsRepository } from "../settings/settings.repository";
import { WorkspaceRepository } from "../workspace/workspace.repository";

export class EditorService {
  constructor(
    private readonly editorRepository: EditorRepository,
    private readonly settingsRepository: SettingsRepository,
    private readonly workspaceRepository: WorkspaceRepository
  ) {}

  async execute(
    sql: string,
    connection?: SqlConnectionInput,
    connectionId?: string
  ): Promise<QueryExecutionResult> {
    const normalizedSql = this.ensureSingleStatement(sql);
    const resolvedConnection = this.resolveConnection(connection, connectionId);
    const result = await this.editorRepository.execute(normalizedSql, resolvedConnection);
    try {
      this.workspaceRepository.appendHistory({
        sqlText: normalizedSql,
        connectionId: connectionId ?? null,
        durationMs: result.durationMs,
        success: true
      });
    } catch {
      // Histórico não deve falhar a resposta da query
    }
    return result;
  }

  async validate(sql: string, connection?: SqlConnectionInput, connectionId?: string): Promise<void> {
    const normalizedSql = this.ensureSingleStatement(sql);
    const resolvedConnection = this.resolveConnection(connection, connectionId);
    await this.editorRepository.validate(normalizedSql, resolvedConnection);
  }

  async getMetadataTree(connection?: SqlConnectionInput, connectionId?: string): Promise<MetadataSchema[]> {
    const resolvedConnection = this.resolveConnection(connection, connectionId);
    return this.editorRepository.getMetadataTree(resolvedConnection);
  }

  async getMetadataTreeFull(
    connection?: SqlConnectionInput,
    connectionId?: string,
    sections?: string
  ): Promise<MetadataTreeFull> {
    const resolvedConnection = this.resolveConnection(connection, connectionId);
    return this.editorRepository.getMetadataTreeFull(resolvedConnection, sections);
  }

  async getSqlTemplates(input: SqlTemplatesQueryInput): Promise<SqlTemplatesResult> {
    const { schema, objectName, kind, limit, connectionId, host, port, user, password, database } = input;
    const resolvedConnection = this.resolveConnection(
      { host, port, user, password, database },
      connectionId
    );
    return this.editorRepository.getSqlTemplates(schema, objectName, kind, resolvedConnection, limit ?? 1000);
  }

  async createTable(input: CreateTableInput, connection?: SqlConnectionInput, connectionId?: string): Promise<void> {
    const resolvedConnection = this.resolveConnection(connection, connectionId);
    await this.editorRepository.createTable(input, resolvedConnection);
  }

  async insertRow(
    input: InsertRowInput,
    connection?: SqlConnectionInput,
    connectionId?: string
  ): Promise<QueryExecutionResult> {
    const resolvedConnection = this.resolveConnection(connection, connectionId);
    return this.editorRepository.insertRow(input, resolvedConnection);
  }

  async updateRow(
    input: UpdateRowInput,
    connection?: SqlConnectionInput,
    connectionId?: string
  ): Promise<QueryExecutionResult> {
    const resolvedConnection = this.resolveConnection(connection, connectionId);
    return this.editorRepository.updateRow(input, resolvedConnection);
  }

  async executePaged(input: EditorExecutePagedInput): Promise<PagedQueryExecutionResult> {
    const normalizedSql = this.ensureSingleStatement(input.sql);
    this.ensureSelectableSql(normalizedSql);
    const resolvedConnection = this.resolveConnection(input.connection, input.connectionId);
    const result = await this.editorRepository.executePaged(normalizedSql, resolvedConnection, {
      page: input.page,
      pageSize: input.pageSize,
      sort: input.sort ?? [],
      countMode: input.countMode
    });
    if (input.page === 1) {
      try {
        this.workspaceRepository.appendHistory({
          sqlText: normalizedSql,
          connectionId: input.connectionId ?? null,
          durationMs: result.durationMs,
          success: true
        });
      } catch {
        // ignore
      }
    }
    return result;
  }

  async *exportCsvLines(input: EditorExportInput): AsyncGenerator<string, void, unknown> {
    const normalizedSql = this.ensureSingleStatement(input.sql);
    this.ensureSelectableSql(normalizedSql);
    const resolvedConnection = this.resolveConnection(input.connection, input.connectionId);
    yield* this.editorRepository.exportCsvLines(normalizedSql, resolvedConnection, input.columns, 500);
  }

  async *exportJsonRows(input: EditorExportInput): AsyncGenerator<string, void, unknown> {
    const normalizedSql = this.ensureSingleStatement(input.sql);
    this.ensureSelectableSql(normalizedSql);
    const resolvedConnection = this.resolveConnection(input.connection, input.connectionId);
    yield* this.editorRepository.exportJsonRows(normalizedSql, resolvedConnection, input.columns, 500);
  }

  async importTable(input: EditorImportInput): Promise<ImportChunkResult> {
    const resolvedConnection = this.resolveConnection(input.connection, input.connectionId);
    return this.editorRepository.importRowsChunk(
      input.schema,
      input.table,
      input.rows,
      resolvedConnection,
      input.chunkIndex ?? 0,
      input.rowOffsetBase ?? 0
    );
  }

  private ensureSelectableSql(sql: string): void {
    const trimmed = sql.trim();
    if (!/^(WITH|SELECT)\b/is.test(trimmed)) {
      throw new Error("Apenas SELECT (ou WITH … SELECT) pode ser paginado ou exportado.");
    }
  }

  private resolveConnection(connection?: SqlConnectionInput, connectionId?: string): SqlConnectionInput | undefined {
    if (connectionId) {
      const stored = this.settingsRepository.getConnectionById(connectionId);
      if (!stored) {
        throw new Error("Conexão não encontrada.");
      }

      return {
        host: stored.host,
        port: stored.port,
        user: stored.user,
        password: stored.password,
        database: stored.database
      };
    }

    return connection;
  }

  private ensureSingleStatement(sql: string): string {
    const trimmedSql = sql.trim();
    if (!trimmedSql) {
      throw new Error("SQL vazio.");
    }

    const cleanedSql = trimmedSql.endsWith(";")
      ? trimmedSql.slice(0, -1).trimEnd()
      : trimmedSql;

    if (!cleanedSql) {
      throw new Error("SQL vazio.");
    }

    if (cleanedSql.includes(";")) {
      throw new Error("Apenas um statement por execução é permitido no MVP.");
    }

    return cleanedSql;
  }
}

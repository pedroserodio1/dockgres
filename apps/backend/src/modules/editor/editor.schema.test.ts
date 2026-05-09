import { describe, expect, it } from "vitest";

import {
  editorCreateTableSchema,
  editorExecutePagedSchema,
  editorExportSchema,
  editorImportSchema,
  editorInsertSchema,
  editorUpdateSchema,
  metadataTreeFullQuerySchema,
  sqlTemplatesQuerySchema
} from "./editor.schema";

describe("editor schemas", () => {
  it("deve rejeitar nome de tabela inválido", () => {
    const result = editorCreateTableSchema.safeParse({
      schema: "public",
      table: "tabela-invalida",
      columns: [{ name: "id", type: "SERIAL" }]
    });

    expect(result.success).toBe(false);
  });

  it("deve aceitar payload válido para insert", () => {
    const result = editorInsertSchema.safeParse({
      schema: "public",
      table: "customers",
      values: { name: "Ada", active: true }
    });

    expect(result.success).toBe(true);
  });

  it("deve exigir where no update", () => {
    const result = editorUpdateSchema.safeParse({
      schema: "public",
      table: "customers",
      where: {},
      values: { name: "Novo" }
    });

    expect(result.success).toBe(false);
  });

  it("deve aceitar query sql-templates", () => {
    const result = sqlTemplatesQuerySchema.safeParse({
      schema: "public",
      objectName: "users",
      kind: "table",
      connectionId: "550e8400-e29b-41d4-a716-446655440000",
      limit: 500
    });
    expect(result.success).toBe(true);
  });

  it("deve aceitar sections em tree/full", () => {
    const result = metadataTreeFullQuerySchema.safeParse({
      connectionId: "550e8400-e29b-41d4-a716-446655440000",
      sections: "tables,views"
    });
    expect(result.success).toBe(true);
  });

  it("deve aceitar execute-paged", () => {
    const result = editorExecutePagedSchema.safeParse({
      sql: "SELECT 1",
      connectionId: "550e8400-e29b-41d4-a716-446655440000",
      page: 2,
      pageSize: 25,
      sort: [{ column: "id", direction: "desc" }],
      countMode: "skip"
    });
    expect(result.success).toBe(true);
  });

  it("deve aceitar export", () => {
    const result = editorExportSchema.safeParse({
      sql: "SELECT 1",
      format: "csv",
      columns: ["a", "b"]
    });
    expect(result.success).toBe(true);
  });

  it("deve aceitar import chunk", () => {
    const result = editorImportSchema.safeParse({
      schema: "public",
      table: "t1",
      rows: [{ x: "1" }],
      chunkIndex: 0,
      rowOffsetBase: 0
    });
    expect(result.success).toBe(true);
  });
});

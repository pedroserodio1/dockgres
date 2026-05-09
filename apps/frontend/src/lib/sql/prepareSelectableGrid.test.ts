import { describe, expect, it } from "vitest";

import { prepareSelectableExecutionSql } from "./prepareSelectableGrid";

describe("prepareSelectableExecutionSql", () => {
  it("não injeta ctid quando o FROM é uma view nos metadados", () => {
    const sql = `SELECT id FROM public.ativos LIMIT 10`;
    const meta = [
      {
        schemaName: "public",
        tables: [],
        views: [{ viewName: "ativos", columns: [] }],
        functions: [],
        enums: []
      }
    ];
    const { executionSql, gridTarget } = prepareSelectableExecutionSql(sql, { metadataSchemas: meta });
    expect(executionSql.toLowerCase()).not.toContain("ctid");
    expect(gridTarget).toEqual({ schema: "public", table: "ativos" });
  });

  it("injeta ctid para tabela base com o mesmo nome não catalogado como view", () => {
    const sql = `SELECT id FROM public.ativos LIMIT 10`;
    const meta = [
      {
        schemaName: "public",
        tables: [
          {
            tableName: "ativos",
            columns: [],
            indexes: [],
            constraints: [],
            foreignKeys: [],
            triggers: []
          }
        ],
        views: [],
        functions: [],
        enums: []
      }
    ];
    const { executionSql } = prepareSelectableExecutionSql(sql, { metadataSchemas: meta });
    expect(executionSql.toLowerCase()).toContain("ctid");
  });
});

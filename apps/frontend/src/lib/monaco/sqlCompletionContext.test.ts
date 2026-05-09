import { describe, expect, it } from "vitest";

import { inferSqlCompletionContext, stripCommentsAndStringsForContext } from "./sqlCompletionContext";

describe("stripCommentsAndStringsForContext", () => {
  it("remove comentários de linha e bloco", () => {
    const s = stripCommentsAndStringsForContext("SELECT 1 -- x\n/* y */ FROM t");
    expect(s).not.toContain("--");
    expect(s).not.toContain("y");
  });

  it("substitui strings simples", () => {
    const s = stripCommentsAndStringsForContext("WHERE name = 'O''Reilly'");
    expect(s).not.toContain("O");
  });
});

describe("inferSqlCompletionContext", () => {
  it("após SELECT lista: select_list", () => {
    expect(inferSqlCompletionContext("SELECT ")).toBe("select_list");
    expect(inferSqlCompletionContext("SELECT id, ")).toBe("select_list");
  });

  it("após FROM / JOIN: from_join", () => {
    expect(inferSqlCompletionContext("SELECT id FROM ")).toBe("from_join");
    expect(inferSqlCompletionContext("SELECT id FROM users LEFT JOIN ")).toBe("from_join");
  });

  it("após WHERE / AND: where_having", () => {
    expect(inferSqlCompletionContext("SELECT id FROM users WHERE ")).toBe("where_having");
    expect(inferSqlCompletionContext("SELECT id FROM t WHERE a = 1 AND ")).toBe("where_having");
  });

  it("ORDER BY / GROUP BY: order_group", () => {
    expect(inferSqlCompletionContext("SELECT id FROM t ORDER BY ")).toBe("order_group");
    expect(inferSqlCompletionContext("SELECT id FROM t GROUP BY ")).toBe("order_group");
  });

  it("consulta vazia ou só espaços: generic", () => {
    expect(inferSqlCompletionContext("")).toBe("generic");
    expect(inferSqlCompletionContext("   ")).toBe("generic");
  });
});

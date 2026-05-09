import { describe, expect, it } from "vitest";
import { validateSqlLocally } from "./validateLocal";

describe("validateSqlLocally", () => {
  it("aceita SELECT válido", () => {
    const r = validateSqlLocally('SELECT 1 AS "x";');
    expect(r.valid).toBe(true);
  });

  it("rejeita sintaxe inválida com mensagem", () => {
    const r = validateSqlLocally("SELCT 1;");
    expect(r.valid).toBe(false);
    if (r.valid === false) {
      expect(r.message.length).toBeGreaterThan(0);
    }
  });
});

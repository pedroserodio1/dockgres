import { describe, expect, it } from "vitest";
import { validateSqlFileName, validateSqlFileSize } from "./sqlFile";

describe("validateSqlFileName", () => {
  it("aceita .sql em qualquer caso", () => {
    expect(validateSqlFileName("dump.SQL").ok).toBe(true);
    expect(validateSqlFileName("x.sql").ok).toBe(true);
  });

  it("rejeita outras extensões", () => {
    const r = validateSqlFileName("file.txt");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/\.sql/i);
  });

  it("rejeita nome vazio", () => {
    expect(validateSqlFileName("   ").ok).toBe(false);
  });
});

describe("validateSqlFileSize", () => {
  it("rejeita tamanho zero", () => {
    expect(validateSqlFileSize(0).ok).toBe(false);
  });

  it("rejeita acima do limite", () => {
    const r = validateSqlFileSize(6 * 1024 * 1024, 5 * 1024 * 1024);
    expect(r.ok).toBe(false);
  });

  it("aceita dentro do limite", () => {
    expect(validateSqlFileSize(1024, 5 * 1024 * 1024).ok).toBe(true);
  });
});

import { describe, expect, it } from "vitest";

import { resultIncludesSortColumn } from "./gridDisplayColumns";

describe("resultIncludesSortColumn", () => {
  it("detecta coluna presente (case-insensitive)", () => {
    expect(resultIncludesSortColumn(["name", "email"], "NAME")).toBe(true);
    expect(resultIncludesSortColumn(["Name"], "name")).toBe(true);
  });

  it("rejeita coluna ausente", () => {
    expect(resultIncludesSortColumn(["name"], "id")).toBe(false);
  });

  it("rejeita lista vazia ou sort vazio", () => {
    expect(resultIncludesSortColumn([], "id")).toBe(false);
    expect(resultIncludesSortColumn(["a"], "")).toBe(false);
  });
});

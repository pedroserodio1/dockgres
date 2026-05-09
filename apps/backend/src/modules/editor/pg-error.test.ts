import { describe, expect, it } from "vitest";

import { isDatabaseError, isPgAuthenticationFailure } from "./pg-error";

describe("pg-error", () => {
  it("detecta erro PostgreSQL com código de 5 caracteres", () => {
    expect(isDatabaseError({ message: "x", code: "42P01" })).toBe(true);
    expect(isDatabaseError(new Error("nope"))).toBe(false);
  });

  it("classifica falha de autenticação", () => {
    expect(isPgAuthenticationFailure({ message: "auth failed", code: "28P01" })).toBe(true);
    expect(isPgAuthenticationFailure({ message: "syntax", code: "42601" })).toBe(false);
  });
});

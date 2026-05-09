import { describe, expect, it } from "vitest";

import { monitorQuerySchema } from "./monitor.schema";

describe("monitorQuerySchema", () => {
  it("aceita só connectionId", () => {
    const r = monitorQuerySchema.safeParse({
      connectionId: "550e8400-e29b-41d4-a716-446655440000"
    });
    expect(r.success).toBe(true);
  });

  it("aceita filtros e credenciais manuais", () => {
    const r = monitorQuerySchema.safeParse({
      host: "localhost",
      port: "5432",
      user: "postgres",
      password: "x",
      database: "dockgres",
      datname: "dockgres",
      usename: "postgres",
      minDurationSeconds: "2"
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.port).toBe(5432);
      expect(r.data.minDurationSeconds).toBe(2);
    }
  });

  it("rejeita minDurationSeconds negativo", () => {
    const r = monitorQuerySchema.safeParse({
      minDurationSeconds: -1
    });
    expect(r.success).toBe(false);
  });
});

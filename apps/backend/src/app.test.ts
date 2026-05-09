import { describe, expect, it } from "vitest";

import { buildApp } from "./app";

const env = {
  NODE_ENV: "test" as const,
  HOST: "127.0.0.1",
  PORT: 3001,
  BODY_LIMIT_BYTES: 1_048_576,
  IMPORT_BODY_LIMIT_BYTES: 10_485_760,
  DOCKER_SOCKET_PATH: "//./pipe/docker_engine",
  PGHOST: "localhost",
  PGPORT: 5432,
  PGUSER: "postgres",
  PGPASSWORD: "postgres",
  PGDATABASE: "dockgres",
  QUERY_TIMEOUT_MS: 15_000,
  CONNECTION_TEST_TIMEOUT_MS: 8000,
  SQLITE_PATH: "./data/test.sqlite",
  QUERY_HISTORY_MAX_ROWS: 1000,
  MONITOR_MAX_ROWS: 200,
  MONITOR_QUERY_TIMEOUT_MS: 5000,
  MONITOR_QUERY_SNIPPET_CHARS: 500
};

describe("App", () => {
  it("deve responder health check", async () => {
    const app = buildApp(env);
    const response = await app.inject({
      method: "GET",
      url: "/health"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      success: true,
      data: { status: "ok" },
      error: null
    });

    await app.close();
  });

  it("deve validar SQLite no ready", async () => {
    const app = buildApp(env);
    const response = await app.inject({
      method: "GET",
      url: "/ready"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      success: true,
      data: { status: "ready", sqlite: "ok" },
      error: null
    });

    await app.close();
  });
});

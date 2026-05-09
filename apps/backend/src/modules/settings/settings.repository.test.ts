import { describe, expect, it } from "vitest";
import Database from "better-sqlite3";

import type { AppEnv } from "../../config/env";
import { SettingsRepository } from "./settings.repository";
import { migrateSqlite } from "./sqlite-migrate";

const dbEnvBase = {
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
  SQLITE_PATH: ":memory:",
  QUERY_HISTORY_MAX_ROWS: 1000
} satisfies AppEnv;

describe("migrateSqlite", () => {
  it("aplica migrações e segunda execução não duplica registros", () => {
    const db = new Database(":memory:");
    migrateSqlite(db);
    const first = db.prepare("SELECT COUNT(*) AS c FROM schema_migrations").get() as { c: number };
    expect(first.c).toBeGreaterThanOrEqual(3);
    migrateSqlite(db);
    const second = db.prepare("SELECT COUNT(*) AS c FROM schema_migrations").get() as { c: number };
    expect(second.c).toBe(first.c);
    db.close();
  });
});

describe("SettingsRepository", () => {
  it("listConnectionsPublic mascara senhas", () => {
    const repo = new SettingsRepository(dbEnvBase);
    repo.createConnection({
      name: "DB",
      host: "localhost",
      port: 5432,
      user: "u",
      password: "secret",
      database: "d"
    });
    const list = repo.listConnectionsPublic();
    expect(list).toHaveLength(1);
    expect(list[0].password).toBe("••••••••");
  });

  it("updateConnection preserva senha quando omitida", () => {
    const repo = new SettingsRepository(dbEnvBase);
    const created = repo.createConnection({
      name: "DB",
      host: "localhost",
      port: 5432,
      user: "u",
      password: "keep-me",
      database: "d"
    });
    repo.updateConnection(created.id, { name: "Renamed", host: "127.0.0.1" });
    const internal = repo.getConnectionById(created.id);
    expect(internal?.password).toBe("keep-me");
  });

  it("persiste workspace prefs no escopo default", () => {
    const repo = new SettingsRepository(dbEnvBase);
    repo.saveWorkspacePrefs({ activeConnectionId: null, activeTabId: null });
    expect(repo.getWorkspacePrefs().activeConnectionId).toBeNull();
    expect(repo.getWorkspacePrefs().activeTabId).toBeNull();
    const id = "550e8400-e29b-41d4-a716-446655440000";
    const tid = "660e8400-e29b-41d4-a716-446655440001";
    repo.saveWorkspacePrefs({ activeConnectionId: id, activeTabId: tid });
    expect(repo.getWorkspacePrefs().activeConnectionId).toBe(id);
    expect(repo.getWorkspacePrefs().activeTabId).toBe(tid);
  });
});

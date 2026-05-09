import { describe, expect, it } from "vitest";

import type { AppEnv } from "../../config/env";
import { WorkspaceRepository } from "./workspace.repository";

const dbEnv = {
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
  QUERY_HISTORY_MAX_ROWS: 5
} satisfies AppEnv;

describe("WorkspaceRepository", () => {
  it("CRUD tabs", () => {
    const repo = new WorkspaceRepository(dbEnv);
    expect(repo.listTabs()).toHaveLength(0);
    const a = repo.createTab({ title: "A", sqlText: "SELECT 1" });
    expect(repo.listTabs()).toHaveLength(1);
    expect(a.sqlText).toBe("SELECT 1");
    const updated = repo.updateTab(a.id, { title: "Renamed" });
    expect(updated?.title).toBe("Renamed");
    expect(repo.deleteTab(a.id)).toBe(true);
    expect(repo.listTabs()).toHaveLength(0);
  });

  it("histórico respeita QUERY_HISTORY_MAX_ROWS", () => {
    const repo = new WorkspaceRepository(dbEnv);
    for (let i = 0; i < 8; i++) {
      repo.appendHistory({
        sqlText: `SELECT ${i}`,
        connectionId: null,
        durationMs: 1,
        success: true
      });
    }
    const list = repo.listHistory({ page: 1, pageSize: 50 });
    expect(list.total).toBe(5);
    expect(list.items.length).toBe(5);
  });

  it("busca no histórico por texto", () => {
    const repo = new WorkspaceRepository(dbEnv);
    repo.appendHistory({
      sqlText: "SELECT alpha_beta FROM t",
      connectionId: null,
      durationMs: 2,
      success: true
    });
    repo.appendHistory({
      sqlText: "SELECT gamma FROM t",
      connectionId: null,
      durationMs: 2,
      success: true
    });
    const found = repo.listHistory({ q: "alpha", page: 1, pageSize: 20 });
    expect(found.total).toBe(1);
    expect(found.items[0].sqlText).toContain("alpha");
  });

  it("favoritos e snippets", () => {
    const repo = new WorkspaceRepository(dbEnv);
    const fav = repo.createFavorite({ name: "F", sqlText: "SELECT 1" });
    expect(repo.listFavorites()).toHaveLength(1);
    expect(repo.updateFavorite(fav.id, { name: "G" })?.name).toBe("G");
    expect(repo.deleteFavorite(fav.id)).toBe(true);

    const sn = repo.createSnippet({ title: "T", body: "SQL", tags: ["x"] });
    expect(repo.listSnippets()).toHaveLength(1);
    expect(repo.listSnippets("x")).toHaveLength(1);
    expect(repo.updateSnippet(sn.id, { body: "NEW" })?.body).toBe("NEW");
    expect(repo.deleteSnippet(sn.id)).toBe(true);
  });

  it("reorderTabs atualiza sort_index", () => {
    const repo = new WorkspaceRepository(dbEnv);
    const a = repo.createTab({ title: "A" });
    const b = repo.createTab({ title: "B" });
    repo.reorderTabs([b.id, a.id]);
    const tabs = repo.listTabs();
    expect(tabs[0].id).toBe(b.id);
    expect(tabs[1].id).toBe(a.id);
  });
});

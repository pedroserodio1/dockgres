import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";

import { AppEnv } from "../../config/env";
import {
  AppSettings,
  CreateConnectionInput,
  StoredConnection,
  StoredConnectionPublic,
  UpdateConnectionInput,
  WORKSPACE_DEFAULT_SCOPE,
  WorkspacePrefs
} from "./settings.types";
import { migrateSqlite } from "./sqlite-migrate";

const MASKED_PASSWORD = "••••••••";

function toPublic(connection: StoredConnection): StoredConnectionPublic {
  return { ...connection, password: MASKED_PASSWORD };
}

function normalizeAppSettings(raw: Partial<AppSettings>): AppSettings {
  const b = DEFAULT_SETTINGS;
  return {
    ...b,
    ...raw,
    theme: raw.theme === "dark" || raw.theme === "light" ? raw.theme : b.theme,
    editorWordWrap: raw.editorWordWrap === "on" || raw.editorWordWrap === "off" ? raw.editorWordWrap : b.editorWordWrap,
    layoutMode: raw.layoutMode === "legacy" || raw.layoutMode === "v2" ? raw.layoutMode : b.layoutMode,
    shortcuts: {
      execute: raw.shortcuts?.execute ?? b.shortcuts.execute,
      validate: raw.shortcuts?.validate ?? b.shortcuts.validate
    },
    editorFontSize: typeof raw.editorFontSize === "number" ? raw.editorFontSize : b.editorFontSize,
    sqlTimeoutMs: typeof raw.sqlTimeoutMs === "number" ? raw.sqlTimeoutMs : b.sqlTimeoutMs,
    defaultRowLimit: typeof raw.defaultRowLimit === "number" ? raw.defaultRowLimit : b.defaultRowLimit,
    sidebarWidth: typeof raw.sidebarWidth === "number" ? raw.sidebarWidth : b.sidebarWidth,
    resultsHeight: typeof raw.resultsHeight === "number" ? raw.resultsHeight : b.resultsHeight
  };
}

const DEFAULT_SETTINGS: AppSettings = {
  theme: "dark",
  editorFontSize: 14,
  editorWordWrap: "on",
  sqlTimeoutMs: 15000,
  defaultRowLimit: 100,
  sidebarWidth: 280,
  resultsHeight: 240,
  layoutMode: "v2",
  shortcuts: {
    execute: "Ctrl+Enter",
    validate: "Ctrl+Shift+V"
  }
};

const DEFAULT_WORKSPACE: WorkspacePrefs = {
  activeConnectionId: null,
  activeTabId: null
};

export class SettingsRepository {
  private readonly db: Database.Database;

  constructor(env: AppEnv) {
    if (env.SQLITE_PATH !== ":memory:") {
      mkdirSync(dirname(env.SQLITE_PATH), { recursive: true });
    }
    this.db = new Database(env.SQLITE_PATH);
    this.db.pragma("journal_mode = WAL");
    migrateSqlite(this.db);
  }

  /** Verificação síncrona para readiness (SELECT 1). */
  ping(): void {
    this.db.prepare("SELECT 1").get();
  }

  getSettings(): AppSettings {
    const row = this.db
      .prepare("SELECT value FROM app_settings WHERE key = 'ui_settings'")
      .get() as { value?: string } | undefined;
    if (!row?.value) {
      this.saveSettings(DEFAULT_SETTINGS);
      return DEFAULT_SETTINGS;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.value) as Partial<AppSettings>;
    } catch {
      this.saveSettings(DEFAULT_SETTINGS);
      return DEFAULT_SETTINGS;
    }
    const merged = normalizeAppSettings(
      parsed && typeof parsed === "object" ? (parsed as Partial<AppSettings>) : {}
    );
    return merged;
  }

  saveSettings(settings: AppSettings): AppSettings {
    const mergedWithDefaults = normalizeAppSettings(settings);
    this.db
      .prepare(
        "INSERT INTO app_settings (key, value) VALUES ('ui_settings', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      )
      .run(JSON.stringify(mergedWithDefaults));
    return mergedWithDefaults;
  }

  getWorkspacePrefs(): WorkspacePrefs {
    const row = this.db
      .prepare("SELECT value FROM workspace_prefs WHERE scope = ?")
      .get(WORKSPACE_DEFAULT_SCOPE) as { value?: string } | undefined;
    if (!row?.value) {
      return { ...DEFAULT_WORKSPACE };
    }
    try {
      const parsed = JSON.parse(row.value) as Partial<WorkspacePrefs>;
      return { ...DEFAULT_WORKSPACE, ...parsed };
    } catch {
      return { ...DEFAULT_WORKSPACE };
    }
  }

  saveWorkspacePrefs(prefs: WorkspacePrefs): WorkspacePrefs {
    const normalized: WorkspacePrefs = {
      activeConnectionId: prefs.activeConnectionId ?? null,
      activeTabId: prefs.activeTabId ?? null
    };
    this.db
      .prepare(
        "INSERT INTO workspace_prefs (scope, value) VALUES (?, ?) ON CONFLICT(scope) DO UPDATE SET value = excluded.value"
      )
      .run(WORKSPACE_DEFAULT_SCOPE, JSON.stringify(normalized));
    return normalized;
  }

  listConnectionsPublic(): StoredConnectionPublic[] {
    return this.listConnectionsInternal().map(toPublic);
  }

  private listConnectionsInternal(): StoredConnection[] {
    return this.db
      .prepare(
        "SELECT id, name, host, port, user, password, database, created_at as createdAt FROM saved_connections ORDER BY created_at DESC"
      )
      .all() as StoredConnection[];
  }

  createConnection(input: CreateConnectionInput): StoredConnectionPublic {
    const connection: StoredConnection = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...input
    };

    this.db
      .prepare(
        "INSERT INTO saved_connections (id, name, host, port, user, password, database, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
      )
      .run(
        connection.id,
        connection.name,
        connection.host,
        connection.port,
        connection.user,
        connection.password,
        connection.database,
        connection.createdAt
      );

    return toPublic(connection);
  }

  getConnectionById(id: string): StoredConnection | null {
    const connection = this.db
      .prepare(
        "SELECT id, name, host, port, user, password, database, created_at as createdAt FROM saved_connections WHERE id = ?"
      )
      .get(id) as StoredConnection | undefined;
    return connection ?? null;
  }

  getConnectionPublicById(id: string): StoredConnectionPublic | null {
    const c = this.getConnectionById(id);
    return c ? toPublic(c) : null;
  }

  updateConnection(id: string, input: UpdateConnectionInput): StoredConnectionPublic | null {
    const existing = this.getConnectionById(id);
    if (!existing) {
      return null;
    }
    let nextPassword = existing.password;
    if (typeof input.password === "string") {
      if (input.password.length > 0) {
        nextPassword = input.password;
      }
    }
    const next: StoredConnection = {
      ...existing,
      name: input.name ?? existing.name,
      host: input.host ?? existing.host,
      port: input.port ?? existing.port,
      user: input.user ?? existing.user,
      database: input.database ?? existing.database,
      password: nextPassword
    };

    this.db
      .prepare(
        "UPDATE saved_connections SET name = ?, host = ?, port = ?, user = ?, password = ?, database = ? WHERE id = ?"
      )
      .run(next.name, next.host, next.port, next.user, next.password, next.database, id);

    return toPublic(next);
  }

  deleteConnection(id: string): void {
    this.db.prepare("DELETE FROM saved_connections WHERE id = ?").run(id);
    this.db.prepare("UPDATE workspace_tabs SET connection_id = NULL WHERE connection_id = ?").run(id);
    const prefs = this.getWorkspacePrefs();
    if (prefs.activeConnectionId === id) {
      this.saveWorkspacePrefs({ ...prefs, activeConnectionId: null });
    }
  }
}

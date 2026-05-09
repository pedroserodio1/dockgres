import Database from "better-sqlite3";

/** Versioned migrations (embed SQL so `tsc` output does not lose .sql assets). */
const MIGRATIONS: { version: string; sql: string }[] = [
  {
    version: "001_initial",
    sql: `
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS saved_connections (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        host TEXT NOT NULL,
        port INTEGER NOT NULL,
        user TEXT NOT NULL,
        password TEXT NOT NULL,
        database TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `
  },
  {
    version: "002_workspace_prefs",
    sql: `
      CREATE TABLE IF NOT EXISTS workspace_prefs (
        scope TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `
  },
  {
    version: "003_workspace",
    sql: `
      CREATE TABLE IF NOT EXISTS workspace_tabs (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        sql_text TEXT NOT NULL DEFAULT '',
        connection_id TEXT,
        cursor_json TEXT,
        last_result_json TEXT,
        sort_index INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_workspace_tabs_sort ON workspace_tabs(sort_index);

      CREATE TABLE IF NOT EXISTS query_history (
        id TEXT PRIMARY KEY,
        sql_text TEXT NOT NULL,
        connection_id TEXT,
        created_at TEXT NOT NULL,
        query_hash TEXT NOT NULL,
        duration_ms INTEGER NOT NULL,
        success INTEGER NOT NULL DEFAULT 1,
        error_message TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_query_history_created ON query_history(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_query_history_conn_created ON query_history(connection_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_query_history_hash ON query_history(query_hash);

      CREATE TABLE IF NOT EXISTS favorite_queries (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        sql_text TEXT NOT NULL,
        connection_id TEXT,
        created_at TEXT NOT NULL,
        source_history_id TEXT
      );

      CREATE TABLE IF NOT EXISTS snippets (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        tags_json TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_snippets_updated ON snippets(updated_at DESC);
    `
  }
];

export function migrateSqlite(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);

  const rows = db.prepare("SELECT version FROM schema_migrations").all() as { version: string }[];
  const applied = new Set(rows.map((row) => row.version));

  const insertApplied = db.prepare(
    `INSERT INTO schema_migrations (version, applied_at) VALUES (?, datetime('now'))`
  );

  for (const { version, sql } of MIGRATIONS) {
    if (applied.has(version)) {
      continue;
    }
    db.exec(sql);
    insertApplied.run(version);
    applied.add(version);
  }

  const check = db.pragma("integrity_check", { simple: true });
  if (check !== "ok") {
    // eslint-disable-next-line no-console
    console.warn(`[dockgres] SQLite integrity_check: ${String(check)}`);
  }
}

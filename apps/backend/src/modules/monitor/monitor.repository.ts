import type { Pool, PoolClient } from "pg";

import { AppEnv } from "../../config/env";
import { EditorRepository } from "../editor/editor.repository";
import type { SqlConnectionInput } from "../editor/editor.types";
import type { MonitorLongQueryRow, MonitorLockRow, MonitorSessionsResult } from "./monitor.types";

export type MonitorFilters = {
  datname?: string;
  usename?: string;
  minDurationSeconds?: number;
};

export class MonitorRepository {
  constructor(
    private readonly env: AppEnv,
    private readonly editorRepository: EditorRepository
  ) {}

  async listLocks(connection: SqlConnectionInput | undefined, filters: MonitorFilters): Promise<MonitorLockRow[]> {
    const pool = this.editorRepository.getSharedPool(connection);
    const snippet = this.env.MONITOR_QUERY_SNIPPET_CHARS;
    const limit = this.env.MONITOR_MAX_ROWS;

    return this.withMonitoringClient(pool, async (client) => {
      const datname = filters.datname ?? null;
      const usename = filters.usename ?? null;

      const result = await client.query<{
        locktype: string;
        mode: string;
        granted: boolean;
        pid: number;
        datname: string | null;
        usename: string | null;
        application_name: string | null;
        wait_event_type: string | null;
        wait_event: string | null;
        query_start: Date | null;
        query_snippet: string | null;
      }>(
        `
        SELECT
          l.locktype::text AS locktype,
          l.mode::text AS mode,
          l.granted,
          l.pid,
          a.datname::text AS datname,
          a.usename::text AS usename,
          a.application_name::text AS application_name,
          a.wait_event_type::text AS wait_event_type,
          a.wait_event::text AS wait_event,
          a.query_start,
          LEFT(COALESCE(a.query, ''), $3)::text AS query_snippet
        FROM pg_locks l
        LEFT JOIN pg_stat_activity a ON a.pid = l.pid
        WHERE l.pid IS NOT NULL
          AND l.pid <> pg_backend_pid()
          AND ($1::text IS NULL OR a.datname::text = $1)
          AND ($2::text IS NULL OR a.usename::text = $2)
        ORDER BY l.granted ASC, l.pid ASC
        LIMIT $4
        `,
        [datname, usename, snippet, limit]
      );

      return result.rows.map((row) => ({
        locktype: row.locktype,
        mode: row.mode,
        granted: row.granted,
        pid: row.pid,
        datname: row.datname,
        usename: row.usename,
        applicationName: row.application_name,
        waitEventType: row.wait_event_type,
        waitEvent: row.wait_event,
        queryStart: row.query_start ? row.query_start.toISOString() : null,
        querySnippet: row.query_snippet
      }));
    });
  }

  async listLongQueries(
    connection: SqlConnectionInput | undefined,
    filters: MonitorFilters
  ): Promise<MonitorLongQueryRow[]> {
    const pool = this.editorRepository.getSharedPool(connection);
    const snippet = this.env.MONITOR_QUERY_SNIPPET_CHARS;
    const limit = this.env.MONITOR_MAX_ROWS;
    const minDur = filters.minDurationSeconds ?? 0;

    return this.withMonitoringClient(pool, async (client) => {
      const result = await client.query<{
        pid: number;
        datname: string | null;
        usename: string | null;
        state: string;
        duration_seconds: string;
        query_snippet: string | null;
      }>(
        `
        SELECT
          a.pid,
          a.datname::text,
          a.usename::text,
          a.state::text AS state,
          EXTRACT(EPOCH FROM (clock_timestamp() - a.query_start))::double precision AS duration_seconds,
          LEFT(a.query, $1)::text AS query_snippet
        FROM pg_stat_activity a
        WHERE a.pid <> pg_backend_pid()
          AND a.state = 'active'
          AND a.query_start IS NOT NULL
          AND EXTRACT(EPOCH FROM (clock_timestamp() - a.query_start)) >= $2::double precision
          AND ($3::text IS NULL OR a.datname = $3)
          AND ($4::text IS NULL OR a.usename = $4)
        ORDER BY duration_seconds DESC NULLS LAST
        LIMIT $5
        `,
        [snippet, minDur, filters.datname ?? null, filters.usename ?? null, limit]
      );

      return result.rows.map((row) => ({
        pid: row.pid,
        datname: row.datname,
        usename: row.usename,
        state: row.state,
        durationSeconds: Number(row.duration_seconds),
        querySnippet: row.query_snippet
      }));
    });
  }

  async getSessions(connection: SqlConnectionInput | undefined, filters: MonitorFilters): Promise<MonitorSessionsResult> {
    const pool = this.editorRepository.getSharedPool(connection);

    return this.withMonitoringClient(pool, async (client) => {
      const datname = filters.datname ?? null;
      const usename = filters.usename ?? null;

      const byState = await client.query<{ state: string; count: string }>(
        `
        SELECT state::text AS state, count(*)::bigint AS count
        FROM pg_stat_activity
        WHERE pid <> pg_backend_pid()
          AND ($1::text IS NULL OR datname = $1)
          AND ($2::text IS NULL OR usename = $2)
        GROUP BY state
        ORDER BY state
        `,
        [datname, usename]
      );

      const byWait = await client.query<{ wait_event_type: string; count: string }>(
        `
        SELECT wait_event_type::text AS wait_event_type, count(*)::bigint AS count
        FROM pg_stat_activity
        WHERE pid <> pg_backend_pid()
          AND wait_event_type IS NOT NULL
          AND ($1::text IS NULL OR datname = $1)
          AND ($2::text IS NULL OR usename = $2)
        GROUP BY wait_event_type
        ORDER BY count DESC
        `,
        [datname, usename]
      );

      const extRow = await client.query<{ exists: boolean }>(
        `SELECT EXISTS (
          SELECT 1 FROM pg_extension WHERE extname = 'pg_stat_statements'
        ) AS exists`
      );
      const statementsAvailable = Boolean(extRow.rows[0]?.exists);

      let avgQueryTimeMs: number | null = null;
      if (statementsAvailable) {
        const avgRow = await client.query<{ avg_ms: string | null }>(
          `
          SELECT AVG(mean_exec_time)::double precision AS avg_ms
          FROM pg_stat_statements
          WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
          `
        );
        const raw = avgRow.rows[0]?.avg_ms;
        avgQueryTimeMs = raw != null && raw !== "" ? Number(raw) : null;
      }

      return {
        byState: byState.rows.map((r) => ({ state: r.state, count: Number(r.count) })),
        byWaitEventType: byWait.rows.map((r) => ({
          waitEventType: r.wait_event_type,
          count: Number(r.count)
        })),
        avgQueryTimeMs,
        statementsAvailable
      };
    });
  }

  private async withMonitoringClient<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const timeout = this.env.MONITOR_QUERY_TIMEOUT_MS;
    const client = await pool.connect();
    try {
      await client.query("BEGIN READ ONLY");
      await client.query(`SET LOCAL statement_timeout = ${timeout}`);
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // ignore
      }
      throw error;
    } finally {
      client.release();
    }
  }
}

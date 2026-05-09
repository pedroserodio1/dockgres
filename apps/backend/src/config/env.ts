import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  BODY_LIMIT_BYTES: z.coerce.number().int().positive().default(1_048_576),
  /** Limite de body para POST /api/editor/table/import (chunks). */
  IMPORT_BODY_LIMIT_BYTES: z.coerce.number().int().positive().default(10_485_760),
  DOCKER_SOCKET_PATH: z.string().default("//./pipe/docker_engine"),
  PGHOST: z.string().default("localhost"),
  PGPORT: z.coerce.number().int().min(1).max(65535).default(5432),
  PGUSER: z.string().default("postgres"),
  PGPASSWORD: z.string().default("postgres"),
  PGDATABASE: z.string().default("dockgres"),
  QUERY_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  CONNECTION_TEST_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
  SQLITE_PATH: z.string().default("./data/dockgres.sqlite"),
  /** Máximo de entradas em query_history; entradas mais antigas são removidas após cada insert. */
  QUERY_HISTORY_MAX_ROWS: z.coerce.number().int().min(100).max(100_000).default(1000),
  /** Limite de linhas por endpoint de monitoramento (locks / long-queries). */
  MONITOR_MAX_ROWS: z.coerce.number().int().min(10).max(2000).default(200),
  /** Timeout curto para consultas internas de monitoramento (ms). */
  MONITOR_QUERY_TIMEOUT_MS: z.coerce.number().int().min(500).max(60_000).default(5000),
  /** Truncamento do texto de query retornado ao cliente. */
  MONITOR_QUERY_SNIPPET_CHARS: z.coerce.number().int().min(64).max(4000).default(500)
});

export type AppEnv = z.infer<typeof envSchema>;

export function getEnv(): AppEnv {
  return envSchema.parse(process.env);
}

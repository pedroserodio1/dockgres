import { z } from "zod";

/** Query string comum aos três GET /api/monitor/* (conexão + filtros opcionais). */
export const monitorQuerySchema = z.object({
  host: z.string().optional(),
  port: z.coerce.number().optional(),
  user: z.string().optional(),
  password: z.string().optional(),
  database: z.string().optional(),
  connectionId: z.string().uuid().optional(),
  /** Filtro por nome do database em pg_stat_activity */
  datname: z.string().optional(),
  /** Filtro por usuário da sessão */
  usename: z.string().optional(),
  /** Só para long-queries: duração mínima em segundos */
  minDurationSeconds: z.coerce.number().min(0).max(86400).optional()
});

export type MonitorQueryInput = z.infer<typeof monitorQuerySchema>;

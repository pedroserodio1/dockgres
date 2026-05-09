export type MonitorLockRow = {
  locktype: string;
  mode: string;
  granted: boolean;
  pid: number;
  datname: string | null;
  usename: string | null;
  applicationName: string | null;
  waitEventType: string | null;
  waitEvent: string | null;
  queryStart: string | null;
  querySnippet: string | null;
};

export type MonitorLongQueryRow = {
  pid: number;
  datname: string | null;
  usename: string | null;
  state: string;
  durationSeconds: number;
  querySnippet: string | null;
};

export type MonitorSessionsResult = {
  byState: Array<{ state: string; count: number }>;
  byWaitEventType: Array<{ waitEventType: string; count: number }>;
  /** Média de mean_exec_time (ms) no pg_stat_statements para o database atual, se disponível. */
  avgQueryTimeMs: number | null;
  statementsAvailable: boolean;
};

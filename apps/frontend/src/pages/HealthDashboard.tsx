import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { OverlayScrim } from "../components/ui/OverlayScrim";
import { SelectField } from "../components/ui/SelectField";
import {
  api,
  type MonitorLockRow,
  type MonitorLongQueryRow,
  type MonitorQueryParams,
  type MonitorSessionsResult
} from "../services/api";
import { useWorkspaceStore } from "../state/workspaceStore";

type Props = {
  onClose: () => void;
};

function mergeMonitorParams(base: MonitorQueryParams, filters: { datname?: string; usename?: string; minDurationSeconds?: number }): MonitorQueryParams {
  return {
    ...base,
    datname: filters.datname,
    usename: filters.usename,
    minDurationSeconds: filters.minDurationSeconds
  };
}

export function HealthDashboard(props: Props) {
  const { selectedConnectionId, manualConnectionForm } = useWorkspaceStore();

  const [datnameFilter, setDatnameFilter] = useState("");
  const [usenameFilter, setUsenameFilter] = useState("");
  const [minDurationInput, setMinDurationInput] = useState("1");
  const [refreshSeconds, setRefreshSeconds] = useState<number>(0);

  const [locks, setLocks] = useState<MonitorLockRow[]>([]);
  const [longQueries, setLongQueries] = useState<MonitorLongQueryRow[]>([]);
  const [sessions, setSessions] = useState<MonitorSessionsResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const baseParams = useMemo((): MonitorQueryParams => {
    if (selectedConnectionId) {
      return { connectionId: selectedConnectionId };
    }
    return {
      host: manualConnectionForm.host,
      port: manualConnectionForm.port,
      user: manualConnectionForm.user,
      password: manualConnectionForm.password,
      database: manualConnectionForm.database
    };
  }, [manualConnectionForm, selectedConnectionId]);

  const filterParams = useMemo(() => {
    const minParsed = Number(minDurationInput.trim());
    const minDurationSeconds =
      minDurationInput.trim() === "" || Number.isNaN(minParsed) ? undefined : minParsed;
    return {
      datname: datnameFilter.trim() || undefined,
      usename: usenameFilter.trim() || undefined,
      minDurationSeconds
    };
  }, [datnameFilter, minDurationInput, usenameFilter]);

  const fullParams = useMemo(() => mergeMonitorParams(baseParams, filterParams), [baseParams, filterParams]);

  const fetchAll = useCallback(async () => {
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setLoading(true);
    setError(null);
    try {
      const sessionsParams = mergeMonitorParams(baseParams, {
        datname: fullParams.datname,
        usename: fullParams.usename
      });
      const [locksRes, longRes, sessRes] = await Promise.all([
        api.monitorLocks(fullParams, { signal: ac.signal }),
        api.monitorLongQueries(fullParams, { signal: ac.signal }),
        api.monitorSessions(sessionsParams, { signal: ac.signal })
      ]);

      if (!locksRes.success || !longRes.success || !sessRes.success) {
        const errMsg = !locksRes.success
          ? locksRes.error.message
          : !longRes.success
            ? longRes.error.message
            : !sessRes.success
              ? sessRes.error.message
              : null;
        setError(errMsg ?? "Falha ao carregar monitoramento.");
        return;
      }

      setLocks(locksRes.data);
      setLongQueries(longRes.data);
      setSessions(sessRes.data);
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") {
        return;
      }
      setError(e instanceof Error ? e.message : "Erro desconhecido.");
    } finally {
      setLoading(false);
    }
  }, [baseParams, fullParams]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (refreshSeconds <= 0) {
      return;
    }
    const id = window.setInterval(() => {
      void fetchAll();
    }, refreshSeconds * 1000);
    return () => window.clearInterval(id);
  }, [fetchAll, refreshSeconds]);

  const blockingLocks = useMemo(() => locks.filter((l) => !l.granted).length, [locks]);

  const alertLevel = useMemo(() => {
    if (longQueries.length >= 20 || blockingLocks >= 10) {
      return "critical" as const;
    }
    if (longQueries.length >= 5 || blockingLocks >= 1) {
      return "warning" as const;
    }
    return null;
  }, [blockingLocks, longQueries.length]);

  const alertClass =
    alertLevel === "critical"
      ? "border-l-4 border-red-500 bg-red-500/10 text-[var(--color-fg)]"
      : alertLevel === "warning"
        ? "border-l-4 border-amber-500 bg-amber-500/10 text-[var(--color-fg)]"
        : "";

  return (
    <OverlayScrim className="flex justify-center overflow-y-auto py-10 px-6">
      <div className="my-auto w-full max-w-6xl rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] p-6 shadow-[var(--shadow-float)] ring-1 ring-[var(--color-border-subtle)]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-4">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--color-fg)]">Saúde do Postgres</h2>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-[var(--color-muted-fg)]">
              Auto-refresh
              <SelectField
                value={String(refreshSeconds)}
                onChange={(e) => setRefreshSeconds(Number(e.target.value))}
              >
                <option value={0}>Desligado</option>
                <option value={3}>3 s</option>
                <option value={10}>10 s</option>
                <option value={30}>30 s</option>
              </SelectField>
            </label>
            <Button variant="secondary" size="sm" onClick={() => void fetchAll()} disabled={loading}>
              {loading ? "Atualizando…" : "Atualizar"}
            </Button>
            <Button variant="ghost" size="sm" onClick={props.onClose}>
              Fechar
            </Button>
          </div>
        </div>

        {alertLevel && (
          <div className={`mb-4 rounded-md px-4 py-3 text-sm ${alertClass}`}>
            {alertLevel === "critical"
              ? "Crítico: muitas queries longas ou locks bloqueantes."
              : "Atenção: incidentes correntes acima do limiar de aviso."}
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-[var(--color-fg)]">
            {error}
          </div>
        )}

        <div className="mb-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
            <div className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Locks (linhas)</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{locks.length}</div>
            <div className="mt-1 text-xs text-[var(--color-muted-fg)]">Bloqueantes: {blockingLocks}</div>
          </div>
          <div className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
            <div className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Queries longas</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{longQueries.length}</div>
          </div>
          <div className="rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4">
            <div className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Tempo médio (pg_stat_statements)</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">
              {sessions?.statementsAvailable && sessions.avgQueryTimeMs != null
                ? `${sessions.avgQueryTimeMs.toFixed(1)} ms`
                : "N/D"}
            </div>
            {!sessions?.statementsAvailable && (
              <div className="mt-1 text-xs text-[var(--color-muted-fg)]">Extensão não instalada ou indisponível.</div>
            )}
          </div>
        </div>

        <div className="mb-6 grid gap-4 md:grid-cols-3">
          <label className="space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Filtrar database</span>
            <Input value={datnameFilter} onChange={(e) => setDatnameFilter(e.target.value)} placeholder="datname" />
          </label>
          <label className="space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Filtrar usuário</span>
            <Input value={usenameFilter} onChange={(e) => setUsenameFilter(e.target.value)} placeholder="usename" />
          </label>
          <label className="space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Duração mín. (s)</span>
            <Input
              value={minDurationInput}
              onChange={(e) => setMinDurationInput(e.target.value)}
              placeholder="ex.: 1"
              inputMode="decimal"
            />
          </label>
        </div>

        <div className="mb-8">
          <h3 className="mb-2 text-sm font-semibold text-[var(--color-fg)]">Sessões por estado</h3>
          <div className="overflow-x-auto rounded-md border border-[var(--color-border-subtle)]">
            <table className="w-full min-w-[280px] border-collapse text-sm">
              <thead className="bg-[var(--color-surface)]">
                <tr className="border-b border-[var(--color-border-subtle)] text-left">
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Estado</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Quantidade</th>
                </tr>
              </thead>
              <tbody>
                {(sessions?.byState ?? []).map((row) => (
                  <tr key={row.state} className="border-b border-[var(--color-border-subtle)]">
                    <td className="px-3 py-2">{row.state}</td>
                    <td className="px-3 py-2 tabular-nums">{row.count}</td>
                  </tr>
                ))}
                {(sessions?.byState ?? []).length === 0 && (
                  <tr>
                    <td className="px-3 py-4 text-[var(--color-muted-fg)]" colSpan={2}>
                      Sem dados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mb-8">
          <h3 className="mb-2 text-sm font-semibold text-[var(--color-fg)]">Wait events</h3>
          <div className="overflow-x-auto rounded-md border border-[var(--color-border-subtle)]">
            <table className="w-full min-w-[320px] border-collapse text-sm">
              <thead className="bg-[var(--color-surface)]">
                <tr className="border-b border-[var(--color-border-subtle)] text-left">
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Tipo</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Quantidade</th>
                </tr>
              </thead>
              <tbody>
                {(sessions?.byWaitEventType ?? []).map((row) => (
                  <tr key={row.waitEventType} className="border-b border-[var(--color-border-subtle)]">
                    <td className="px-3 py-2">{row.waitEventType}</td>
                    <td className="px-3 py-2 tabular-nums">{row.count}</td>
                  </tr>
                ))}
                {(sessions?.byWaitEventType ?? []).length === 0 && (
                  <tr>
                    <td className="px-3 py-4 text-[var(--color-muted-fg)]" colSpan={2}>
                      Sem waits ou sem dados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mb-8">
          <h3 className="mb-2 text-sm font-semibold text-[var(--color-fg)]">Queries longas</h3>
          <div className="max-h-72 overflow-auto rounded-md border border-[var(--color-border-subtle)]">
            <table className="w-full min-w-[720px] border-collapse text-sm">
              <thead className="sticky top-0 bg-[var(--color-surface)]">
                <tr className="border-b border-[var(--color-border-subtle)] text-left">
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Pid</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">DB</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">User</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">s</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Query</th>
                </tr>
              </thead>
              <tbody>
                {longQueries.map((row) => (
                  <tr key={row.pid} className="border-b border-[var(--color-border-subtle)] align-top">
                    <td className="px-3 py-2 tabular-nums">{row.pid}</td>
                    <td className="px-3 py-2">{row.datname ?? "—"}</td>
                    <td className="px-3 py-2">{row.usename ?? "—"}</td>
                    <td className="px-3 py-2 tabular-nums">{row.durationSeconds.toFixed(1)}</td>
                    <td className="max-w-md whitespace-pre-wrap break-all px-3 py-2 font-mono text-xs">{row.querySnippet ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold text-[var(--color-fg)]">Locks</h3>
          <div className="max-h-72 overflow-auto rounded-md border border-[var(--color-border-subtle)]">
            <table className="w-full min-w-[960px] border-collapse text-sm">
              <thead className="sticky top-0 bg-[var(--color-surface)]">
                <tr className="border-b border-[var(--color-border-subtle)] text-left">
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Grant</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Pid</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Modo</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Tipo</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">DB</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">User</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Wait</th>
                  <th className="px-3 py-2 font-medium text-[var(--color-muted-fg)]">Query</th>
                </tr>
              </thead>
              <tbody>
                {locks.map((row, idx) => (
                  <tr key={`${row.pid}-${idx}`} className="border-b border-[var(--color-border-subtle)] align-top">
                    <td className="px-3 py-2">{row.granted ? "sim" : "não"}</td>
                    <td className="px-3 py-2 tabular-nums">{row.pid}</td>
                    <td className="px-3 py-2">{row.mode}</td>
                    <td className="px-3 py-2">{row.locktype}</td>
                    <td className="px-3 py-2">{row.datname ?? "—"}</td>
                    <td className="px-3 py-2">{row.usename ?? "—"}</td>
                    <td className="px-3 py-2">{row.waitEventType ?? "—"}</td>
                    <td className="max-w-md whitespace-pre-wrap break-all px-3 py-2 font-mono text-xs">{row.querySnippet ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </OverlayScrim>
  );
}

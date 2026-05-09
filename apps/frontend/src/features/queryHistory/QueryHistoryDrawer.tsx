import { useEffect, useState } from "react";
import { api, type QueryHistoryEntryDto, type StoredConnection } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { DrawerPortal } from "../../components/ui/DrawerPortal";
import { Input } from "../../components/ui/Input";
import { SelectField } from "../../components/ui/SelectField";

type Props = {
  open: boolean;
  onClose: () => void;
  connections: StoredConnection[];
  onPickSql: (sql: string) => void;
  /** Abre o fluxo de nome para criar favorito a partir do histórico */
  onFavoriteEntry?: (entry: QueryHistoryEntryDto) => void;
};

export function QueryHistoryDrawer(props: Props) {
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [connectionFilter, setConnectionFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<{ items: QueryHistoryEntryDto[]; total: number } | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 350);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (!props.open) {
      return;
    }
    setPage(1);
  }, [props.open, debouncedQ, connectionFilter]);

  useEffect(() => {
    if (!props.open) {
      return;
    }
    let cancelled = false;
    void (async () => {
      setLoading(true);
      const res = await api.listQueryHistory({
        q: debouncedQ.trim() || undefined,
        connectionId: connectionFilter || undefined,
        page,
        pageSize: 25
      });
      if (!cancelled && res.success) {
        setData({ items: res.data.items, total: res.data.total });
      }
      if (!cancelled) {
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.open, debouncedQ, connectionFilter, page, refreshVersion]);

  if (!props.open) {
    return null;
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / 25)) : 1;

  return (
    <DrawerPortal>
      <button
        type="button"
        className="fixed inset-0 z-[10040] bg-black/50 backdrop-blur-[2px]"
        aria-label="Fechar histórico"
        onClick={props.onClose}
      />
      <aside className="fixed top-0 right-0 z-[10050] flex h-full w-full max-w-md flex-col border-l border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-float)] ring-1 ring-[var(--color-border-subtle)]">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] px-5 py-4">
          <h2 className="text-[length:var(--text-body)] font-semibold tracking-tight text-[var(--color-fg)]">Histórico de queries</h2>
          <Button variant="ghost" size="sm" onClick={props.onClose}>
            Fechar
          </Button>
        </header>
        <div className="space-y-3 border-b border-[var(--color-border-subtle)] px-5 py-4">
          <Input placeholder="Buscar SQL..." value={q} onChange={(event) => setQ(event.target.value)} />
          <label className="flex flex-col gap-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Conexão</span>
            <SelectField value={connectionFilter} onChange={(event) => setConnectionFilter(event.target.value)}>
              <option value="">Todas</option>
              {props.connections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </SelectField>
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          {loading && <p className="text-xs text-[var(--color-muted-fg)]">Carregando…</p>}
          {!loading &&
            data?.items.map((entry) => (
              <div
                key={entry.id}
                className="mb-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg)] p-3 text-xs shadow-[var(--shadow-soft)]"
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-[var(--color-muted-fg)]">
                  <span>{new Date(entry.createdAt).toLocaleString()}</span>
                  <span>{entry.durationMs} ms</span>
                </div>
                <pre className="max-h-32 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-[var(--color-fg)]">
                  {entry.sqlText}
                </pre>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button variant="secondary" className="text-xs" onClick={() => props.onPickSql(entry.sqlText)}>
                    Usar no editor
                  </Button>
                  <Button
                    variant="secondary"
                    className="text-xs"
                    onClick={() => props.onFavoriteEntry?.(entry)}
                  >
                    Favoritar
                  </Button>
                  <Button
                    variant="secondary"
                    className="text-xs"
                    onClick={() =>
                      void (async () => {
                        await api.deleteQueryHistoryEntry(entry.id);
                        setRefreshVersion((v) => v + 1);
                      })()
                    }
                  >
                    Remover
                  </Button>
                </div>
              </div>
            ))}
          {!loading && data && data.items.length === 0 && (
            <p className="text-xs text-[var(--color-muted-fg)]">Nenhuma entrada encontrada.</p>
          )}
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-subtle)] px-5 py-4 text-[length:var(--text-label)]">
          <span>
            Página {page} / {totalPages} ({data?.total ?? 0} itens)
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Anterior
            </Button>
            <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Próxima
            </Button>
          </div>
        </footer>
      </aside>
    </DrawerPortal>
  );
}

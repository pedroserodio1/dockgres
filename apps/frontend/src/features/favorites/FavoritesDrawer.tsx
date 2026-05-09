import { useEffect, useMemo, useState } from "react";
import { api, type FavoriteQueryDto, type StoredConnection } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { DrawerPortal } from "../../components/ui/DrawerPortal";
import { Input } from "../../components/ui/Input";

type Props = {
  open: boolean;
  onClose: () => void;
  connections: StoredConnection[];
  onPickSql: (sql: string, connectionId: string | null) => void;
  /** Incrementado pelo pai após mutações para forçar reload */
  refreshKey?: number;
  onRenameFavorite?: (id: string, currentName: string) => void;
  onDeleteFavorite?: (id: string) => void;
};

function connectionLabel(connections: StoredConnection[], connectionId: string | null): string {
  if (!connectionId) return "—";
  return connections.find((c) => c.id === connectionId)?.name ?? connectionId.slice(0, 8);
}

export function FavoritesDrawer(props: Props) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<FavoriteQueryDto[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    setLoading(true);
    const res = await api.listFavoriteQueries();
    if (res.success) {
      setItems(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!props.open) {
      return;
    }
    queueMicrotask(() => {
      void reload();
    });
  }, [props.open, props.refreshKey]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return items;
    return items.filter(
      (f) =>
        f.name.toLowerCase().includes(needle) ||
        f.sqlText.toLowerCase().includes(needle)
    );
  }, [items, q]);

  if (!props.open) {
    return null;
  }

  return (
    <DrawerPortal>
      <button
        type="button"
        className="fixed inset-0 z-[10040] bg-black/50 backdrop-blur-[2px]"
        aria-label="Fechar favoritos"
        onClick={props.onClose}
      />
      <aside className="fixed top-0 right-0 z-[10050] flex h-full w-full max-w-md flex-col border-l border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-float)] ring-1 ring-[var(--color-border-subtle)]">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] px-5 py-4">
          <h2 className="text-[length:var(--text-body)] font-semibold tracking-tight text-[var(--color-fg)]">Favoritos</h2>
          <Button variant="ghost" size="sm" onClick={props.onClose}>
            Fechar
          </Button>
        </header>
        <div className="border-b border-[var(--color-border-subtle)] px-5 py-4">
          <Input
            placeholder="Buscar por nome ou SQL..."
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          {loading && <p className="text-xs text-[var(--color-muted-fg)]">Carregando…</p>}
          {!loading &&
            filtered.map((fav) => (
              <div
                key={fav.id}
                className="mb-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg)] p-3 text-xs shadow-[var(--shadow-soft)]"
              >
                <div className="font-medium text-[var(--color-fg)]">{fav.name}</div>
                <div className="mt-1 text-[var(--color-muted-fg)]">
                  Conexão: {connectionLabel(props.connections, fav.connectionId)}
                </div>
                <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-[var(--color-fg)]">
                  {fav.sqlText}
                </pre>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    className="text-xs"
                    onClick={() => props.onPickSql(fav.sqlText, fav.connectionId)}
                  >
                    Usar no editor
                  </Button>
                  <Button
                    variant="secondary"
                    className="text-xs"
                    onClick={() => props.onRenameFavorite?.(fav.id, fav.name)}
                  >
                    Renomear
                  </Button>
                  <Button
                    variant="secondary"
                    className="text-xs"
                    onClick={() => props.onDeleteFavorite?.(fav.id)}
                  >
                    Excluir
                  </Button>
                </div>
              </div>
            ))}
          {!loading && filtered.length === 0 && (
            <p className="text-xs text-[var(--color-muted-fg)]">
              {items.length === 0
                ? "Nenhum favorito salvo. Use “Salvar favorito” na barra ou “Favoritar” no histórico."
                : "Nenhum resultado para a busca."}
            </p>
          )}
        </div>
      </aside>
    </DrawerPortal>
  );
}

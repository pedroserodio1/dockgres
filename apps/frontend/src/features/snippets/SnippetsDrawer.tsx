import { useCallback, useEffect, useState } from "react";
import { api, type SnippetDto } from "../../services/api";
import { Button } from "../../components/ui/Button";
import { DrawerPortal } from "../../components/ui/DrawerPortal";
import { Input } from "../../components/ui/Input";

type Props = {
  open: boolean;
  onClose: () => void;
  onInsert: (body: string) => void;
  refreshKey?: number;
  onOpenCreateSnippet?: () => void;
  onDeleteSnippet?: (id: string) => void;
};

export function SnippetsDrawer(props: Props) {
  const [tagFilter, setTagFilter] = useState("");
  const [snippets, setSnippets] = useState<SnippetDto[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    const res = await api.listSnippets(tagFilter.trim() || undefined);
    if (res.success) {
      setSnippets(res.data);
    }
    setLoading(false);
  }, [tagFilter]);

  useEffect(() => {
    if (!props.open) {
      return;
    }
    queueMicrotask(() => {
      void reload();
    });
  }, [props.open, props.refreshKey, reload]);

  if (!props.open) {
    return null;
  }

  return (
    <DrawerPortal>
      <button
        type="button"
        className="fixed inset-0 z-[10040] bg-black/50 backdrop-blur-[2px]"
        aria-label="Fechar snippets"
        onClick={props.onClose}
      />
      <aside className="fixed top-0 right-0 z-[10050] flex h-full w-full max-w-md flex-col border-l border-[var(--color-border-subtle)] bg-[var(--color-surface)] shadow-[var(--shadow-float)] ring-1 ring-[var(--color-border-subtle)]">
        <header className="flex items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] px-5 py-4">
          <h2 className="text-[length:var(--text-body)] font-semibold tracking-tight text-[var(--color-fg)]">Snippets</h2>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => props.onOpenCreateSnippet?.()}>
              Novo
            </Button>
            <Button variant="ghost" size="sm" onClick={props.onClose}>
              Fechar
            </Button>
          </div>
        </header>
        <div className="space-y-2 border-b border-[var(--color-border-subtle)] px-5 py-4">
          <label className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">
            Filtrar por tag
            <Input
              className="mt-1.5"
              placeholder="Ex.: ddl"
              value={tagFilter}
              onChange={(event) => setTagFilter(event.target.value)}
            />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          {loading && <p className="text-xs text-[var(--color-muted-fg)]">Carregando…</p>}
          {!loading &&
            snippets.map((sn) => (
              <div
                key={sn.id}
                className="mb-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-bg)] p-3 text-xs shadow-[var(--shadow-soft)]"
              >
                <div className="font-medium text-[var(--color-fg)]">{sn.title}</div>
                {sn.tags.length > 0 && (
                  <div className="mt-1 text-[var(--color-muted-fg)]">{sn.tags.join(", ")}</div>
                )}
                <pre className="mt-2 max-h-28 overflow-auto whitespace-pre-wrap font-mono text-[11px]">
                  {sn.body}
                </pre>
                <div className="mt-2 flex gap-2">
                  <Button variant="secondary" className="text-xs" onClick={() => props.onInsert(sn.body)}>
                    Inserir no editor
                  </Button>
                  <Button variant="secondary" className="text-xs" onClick={() => props.onDeleteSnippet?.(sn.id)}>
                    Excluir
                  </Button>
                </div>
              </div>
            ))}
          {!loading && snippets.length === 0 && (
            <p className="text-xs text-[var(--color-muted-fg)]">Nenhum snippet.</p>
          )}
        </div>
      </aside>
    </DrawerPortal>
  );
}

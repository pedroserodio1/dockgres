import { Button } from "./ui/Button";
import { ToolbarButton } from "./ui/ToolbarButton";

type Props = {
  title: string;
  onExecute: () => void;
  onValidate: () => void;
  onHistory: () => void;
  onSnippets: () => void;
  onFavorites: () => void;
  onSaveFavorite: () => void;
  isRunning: boolean;
  isValidating: boolean;
};

export function SqlEditorToolbar(props: Props) {
  const disabled = props.isRunning || props.isValidating;

  return (
    <header className="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 sm:px-4">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[length:var(--text-body)] font-medium text-[var(--color-fg)]">{props.title}</div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5">
        <ToolbarButton
          type="button"
          aria-label="Histórico de queries"
          title="Histórico"
          disabled={disabled}
          className="min-h-9 min-w-9"
          onClick={props.onHistory}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l4 2" />
          </svg>
        </ToolbarButton>
        <ToolbarButton
          type="button"
          aria-label="Snippets"
          title="Snippets"
          disabled={disabled}
          className="min-h-9 min-w-9"
          onClick={props.onSnippets}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
            <polyline points="16 18 22 12 16 6" />
            <polyline points="8 6 2 12 8 18" />
          </svg>
        </ToolbarButton>
        <ToolbarButton
          type="button"
          aria-label="Favoritos"
          title="Favoritos"
          disabled={disabled}
          className="min-h-9 min-w-9"
          onClick={props.onFavorites}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
            <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
        </ToolbarButton>
        <ToolbarButton
          type="button"
          aria-label="Salvar como favorito"
          title="Salvar favorito"
          disabled={disabled}
          className="min-h-9 min-w-9"
          onClick={props.onSaveFavorite}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
            <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
            <line x1="12" x2="12" y1="7" y2="13" />
            <line x1="9" x2="15" y1="10" y2="10" />
          </svg>
        </ToolbarButton>
        <ToolbarButton
          type="button"
          aria-label={props.isValidating ? "A validar…" : "Validar SQL"}
          title={props.isValidating ? "Validando…" : "Validar"}
          disabled={props.isValidating || props.isRunning}
          className="min-h-9 min-w-9"
          onClick={props.onValidate}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
        </ToolbarButton>
        <Button
          type="button"
          variant="primary"
          size="lg"
          className="inline-flex items-center gap-2"
          onClick={props.onExecute}
          disabled={disabled}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" className="shrink-0 opacity-95" aria-hidden>
            <path d="M8 5v14l11-7L8 5z" />
          </svg>
          <span>{props.isRunning ? "Executando…" : "Executar"}</span>
          {!props.isRunning ? (
            <span className="hidden font-normal opacity-90 sm:inline">(Ctrl+Enter)</span>
          ) : null}
        </Button>
      </div>
    </header>
  );
}

import type { WorkspaceTabDto } from "../../services/api";
import { cn } from "../../lib/cn";

type Props = {
  tabs: WorkspaceTabDto[];
  activeTabId?: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onClose: (id: string) => void;
  onRename: (id: string) => void;
};

export function WorkspaceTabBar(props: Props) {
  return (
    <div className="flex min-h-11 shrink-0 items-end gap-1 overflow-x-auto bg-[var(--color-bg)] px-2 pt-2">
      {props.tabs.map((tab) => {
        const active = tab.id === props.activeTabId;
        return (
          <div
            key={tab.id}
            className={cn(
              "flex max-w-[220px] shrink-0 items-stretch overflow-hidden rounded-t-[var(--radius-md)] border border-b-0 transition-[background-color,border-color,color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
              active
                ? "border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-fg)] shadow-[0_-1px_0_0_var(--color-primary)]"
                : "border-transparent bg-transparent text-[var(--color-muted-fg)] hover:border-[var(--color-border-subtle)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-fg)]"
            )}
          >
            <button
              type="button"
              className="min-w-0 flex-1 truncate px-3 py-2 text-left text-[length:var(--text-body)] font-medium transition-colors duration-[var(--duration-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/45"
              title={tab.title}
              onClick={() => props.onSelect(tab.id)}
              onDoubleClick={() => props.onRename(tab.id)}
            >
              {tab.title}
            </button>
            <button
              type="button"
              className="relative z-10 flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-md text-lg leading-none text-[var(--color-muted-fg)] transition-colors duration-[var(--duration-fast)] hover:bg-[var(--color-accent-muted)] hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/45"
              title="Fechar aba"
              aria-label={`Fechar aba ${tab.title}`}
              onMouseDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
              }}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                props.onClose(tab.id);
              }}
            >
              ×
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="mb-0.5 shrink-0 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] px-3 py-2 text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)] transition-[border-color,color,background-color] duration-[var(--duration-fast)] hover:border-[var(--color-primary)]/50 hover:bg-[var(--color-accent-muted)] hover:text-[var(--color-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/45"
        onClick={() => props.onAdd()}
      >
        + Aba
      </button>
    </div>
  );
}

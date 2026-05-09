import { ToolbarButton } from "../ui/ToolbarButton";
import { cn } from "../../lib/cn";

type Props = {
  isLoading: boolean;
  onRefresh: () => void;
};

export function SidebarHeader(props: Props) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-4">
      <div className="min-w-0">
        <h1 className="text-[length:var(--text-title)] font-semibold tracking-tight text-[var(--color-fg)]">Dockgres Explorer</h1>
        <p className="mt-1 text-[length:var(--text-label)] text-[var(--color-muted-fg)]">Schema &amp; SQL</p>
      </div>
      <ToolbarButton
        title="Atualizar metadados"
        aria-busy={props.isLoading}
        disabled={props.isLoading}
        onClick={props.onRefresh}
        className={cn("shrink-0 px-3", props.isLoading && "animate-pulse")}
      >
        {props.isLoading ? "…" : "↻"}
      </ToolbarButton>
    </div>
  );
}

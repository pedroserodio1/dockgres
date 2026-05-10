import type { MouseEventHandler } from "react";
import { cn } from "../../lib/cn";

type ResizeHandleProps = {
  direction: "horizontal" | "vertical";
  label: string;
  onMouseDown: MouseEventHandler<HTMLDivElement>;
};

export function ResizeHandle(props: ResizeHandleProps) {
  const cursor = props.direction === "horizontal" ? "cursor-col-resize" : "cursor-row-resize";

  return (
    <div
      role="separator"
      aria-orientation={props.direction === "horizontal" ? "vertical" : "horizontal"}
      aria-label={props.label}
      title={props.label}
      tabIndex={0}
      className={cn(
        "group relative z-20 shrink-0 bg-[var(--color-border-subtle)] transition-colors duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
        "hover:bg-[var(--color-primary)]/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]",
        cursor,
        props.direction === "horizontal" ? "h-full w-full" : "h-1.5 w-full"
      )}
      onMouseDown={props.onMouseDown}
    >
      {props.direction === "horizontal" ? (
        <span className="pointer-events-none absolute inset-y-3 left-1/2 w-px -translate-x-1/2 bg-[var(--color-primary)]/25 opacity-0 transition-opacity group-hover:opacity-100" />
      ) : (
        <span className="pointer-events-none absolute inset-x-3 top-1/2 h-px -translate-y-1/2 bg-[var(--color-primary)]/25 opacity-0 transition-opacity group-hover:opacity-100" />
      )}
    </div>
  );
}

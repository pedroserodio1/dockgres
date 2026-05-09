import { cn } from "../cn";

export function sqlUploadZoneSurface(state: "idle" | "drag" | "disabled") {
  return cn(
    "relative flex min-h-[140px] cursor-pointer flex-col items-center justify-center rounded-[var(--radius-lg)] border border-dashed px-4 py-8 text-center transition-[border-color,background-color,box-shadow,transform] duration-[var(--duration-medium)] ease-[var(--ease-standard)]",
    state === "disabled" && "pointer-events-none opacity-50",
    state === "drag" &&
      "border-[var(--color-primary)] bg-[var(--color-accent-muted)] shadow-[0_0_0_1px_var(--color-primary)] shadow-[var(--shadow-soft)] ring-2 ring-[var(--color-primary)]/25",
    state === "idle" &&
      "border-[var(--color-border)] bg-[var(--color-surface-2)] hover:border-[var(--color-primary)]/45 hover:bg-[var(--color-surface-elevated)] hover:shadow-[var(--shadow-soft)]"
  );
}

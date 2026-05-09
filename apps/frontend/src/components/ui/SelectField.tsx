import type { SelectHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement>;

const selectBase =
  "w-full cursor-pointer appearance-none rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-bg)] bg-[length:1rem] bg-[right_0.65rem_center] bg-no-repeat px-3 py-2 pr-9 text-sm text-[var(--color-fg)] transition-[border-color,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-standard)] focus-visible:border-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/35 disabled:cursor-not-allowed disabled:opacity-50";

/** Chevron via mask — avoids extra SVG in JSX */
const chevronStyle = {
  backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%238b92a8' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")`
} as const;

export function SelectField(props: SelectFieldProps) {
  const { className, style, ...rest } = props;
  return (
    <select
      className={cn(selectBase, className)}
      style={{ ...chevronStyle, ...style }}
      {...rest}
    />
  );
}

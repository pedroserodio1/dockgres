import type { TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

const base =
  "w-full rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-bg)] p-3 font-mono text-[13px] leading-relaxed text-[var(--color-fg)] transition-[border-color,box-shadow] duration-[var(--duration-fast)] placeholder:text-[var(--color-muted-fg)] focus-visible:border-[var(--color-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/35 disabled:opacity-50";

export function Textarea(props: TextareaProps) {
  const { className, ...rest } = props;
  return <textarea className={cn(base, className)} {...rest} />;
}

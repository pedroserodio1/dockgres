import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
};

const variantClass: Record<ButtonVariant, string> = {
  primary:
    "border-[var(--color-primary-border)] bg-[var(--color-primary)] text-white shadow-[var(--shadow-soft)] hover:bg-[var(--color-primary-hover)] active:brightness-95",
  secondary:
    "border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-fg)] hover:bg-[var(--color-surface-2)] active:bg-[var(--color-surface)]",
  outline:
    "border-[var(--color-border-strong)] bg-transparent text-[var(--color-fg)] hover:bg-[var(--color-accent-muted)] active:bg-[var(--color-surface-2)]",
  ghost:
    "border-transparent bg-transparent text-[var(--color-muted-fg)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-fg)] active:bg-[var(--color-surface-elevated)]",
  danger:
    "border-transparent bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)] hover:brightness-110 active:brightness-95"
};

const sizeClass: Record<ButtonSize, string> = {
  sm: "min-h-7 gap-1 px-2.5 py-1 text-[length:var(--text-label)]",
  md: "min-h-8 gap-1.5 px-3 py-1.5 text-[length:var(--text-body)]",
  lg: "min-h-10 gap-2 px-5 py-2 text-sm font-semibold shadow-[var(--shadow-soft)]"
};

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)]";

export function Button(props: ButtonProps) {
  const { variant = "secondary", size = "md", className, children, ...rest } = props;
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-[var(--radius-md)] border font-medium transition-[background-color,border-color,color,box-shadow,filter] duration-[var(--duration-fast)] ease-[var(--ease-standard)] disabled:pointer-events-none disabled:opacity-45",
        focusRing,
        variantClass[variant],
        sizeClass[size],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

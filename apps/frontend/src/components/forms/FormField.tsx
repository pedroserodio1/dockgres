import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

type FormFieldProps = {
  id: string;
  label: string;
  error?: string | null;
  children: ReactNode;
  className?: string;
};

export function FormField(props: FormFieldProps) {
  return (
    <div className={cn("space-y-1.5", props.className)}>
      <label htmlFor={props.id} className="block text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">
        {props.label}
      </label>
      {props.children}
      {props.error ? (
        <p id={`${props.id}-error`} className="text-[length:var(--text-label)] text-[var(--color-danger-fg)]" role="alert">
          {props.error}
        </p>
      ) : null}
    </div>
  );
}

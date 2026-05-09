import { useMemo, useState } from "react";
import { cn } from "../../lib/cn";

type StatusVariant = "neutral" | "success" | "error" | "warning";

function inferVariant(message: string): StatusVariant {
  const m = message.trim().toLowerCase();
  if (!m) {
    return "neutral";
  }
  if (m.startsWith("erro") || m.includes("error") || m.includes("falhou") || m.includes("sql_error") || m.includes("pg_auth")) {
    return "error";
  }
  if (m.startsWith("aviso") || m.includes("warning") || m.includes("atenção")) {
    return "warning";
  }
  if (
    m.includes("ok") ||
    m.includes("sucesso") ||
    m.includes("salvo") ||
    m.includes("criada") ||
    m.includes("atualizada") ||
    m.startsWith("teste de conexão ok")
  ) {
    return "success";
  }
  return "neutral";
}

const shell: Record<StatusVariant, string> = {
  neutral: "border-[var(--color-border-subtle)] bg-[var(--color-surface-2)] text-[var(--color-fg)]",
  success: "border-emerald-500/25 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]",
  error: "border-red-500/25 bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]",
  warning: "border-amber-500/25 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]"
};

type Props = {
  message: string;
};

export function ResultsStatus(props: Props) {
  const [expanded, setExpanded] = useState(false);
  const variant = useMemo(() => inferVariant(props.message), [props.message]);
  const long = props.message.length > 220;
  const shown = expanded || !long ? props.message : `${props.message.slice(0, 220)}…`;

  if (!props.message.trim()) {
    return null;
  }

  return (
    <div className="shrink-0 px-5 pb-3">
      <div
        role="status"
        className={cn(
          "rounded-[var(--radius-lg)] border px-4 py-3 text-[length:var(--text-body)] leading-relaxed shadow-[var(--shadow-soft)] transition-[box-shadow] duration-[var(--duration-fast)]",
          shell[variant]
        )}
      >
        <div className="whitespace-pre-wrap break-words font-medium">{shown}</div>
        {long ? (
          <button
            type="button"
            className="mt-2 text-[length:var(--text-label)] font-semibold text-[var(--color-primary)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/45"
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? "Mostrar menos" : "Detalhes completos"}
          </button>
        ) : null}
      </div>
    </div>
  );
}

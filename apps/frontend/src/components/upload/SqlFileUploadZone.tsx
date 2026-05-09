import type { ChangeEvent, DragEvent } from "react";
import { useRef, useState } from "react";
import { cn } from "../../lib/cn";
import { sqlUploadZoneSurface } from "../../lib/ui/uploadClasses";

type Props = {
  disabled?: boolean;
  loading?: boolean;
  error?: string | null;
  onFile: (file: File) => void;
};

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function SqlFileUploadZone(props: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const surfaceState = props.disabled ? "disabled" : dragOver ? "drag" : "idle";

  const handleFiles = (list: FileList | null) => {
    const file = list?.[0];
    if (file) {
      props.onFile(file);
    }
  };

  return (
    <div className="space-y-3">
      <input
        ref={inputRef}
        type="file"
        accept=".sql,application/sql,text/plain"
        className="sr-only"
        tabIndex={-1}
        disabled={props.disabled}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          handleFiles(event.target.files);
          event.target.value = "";
        }}
      />
      <div
        role="button"
        tabIndex={props.disabled ? -1 : 0}
        aria-disabled={props.disabled}
        className={cn(sqlUploadZoneSurface(surfaceState), props.loading && "pointer-events-none animate-pulse")}
        onDragEnter={(event: DragEvent) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragOver={(event: DragEvent) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={(event: DragEvent) => {
          event.preventDefault();
          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            setDragOver(false);
          }
        }}
        onDrop={(event: DragEvent) => {
          event.preventDefault();
          setDragOver(false);
          handleFiles(event.dataTransfer.files);
        }}
        onClick={() => {
          if (!props.disabled && !props.loading) {
            inputRef.current?.click();
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
      >
        <div
          className={cn(
            "mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[var(--color-border-subtle)] bg-[var(--color-bg)] text-[var(--color-primary)] transition-transform duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
            dragOver && "scale-110 border-[var(--color-primary)]/40"
          )}
          aria-hidden
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
            <path d="M12 16V4m0 0l4 4m-4-4L8 8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4" strokeLinecap="round" />
          </svg>
        </div>
        <p className="text-[length:var(--text-body)] font-medium text-[var(--color-fg)]">
          {props.loading ? "A ler ficheiro…" : "Solte o .sql aqui ou clique para escolher"}
        </p>
        <p className="mt-1.5 text-[length:var(--text-label)] text-[var(--color-muted-fg)]">
          Apenas ficheiros <span className="font-mono text-[var(--color-fg)]">.sql</span>
        </p>
      </div>
      {props.error ? (
        <p className="text-[length:var(--text-label)] text-[var(--color-danger-fg)]" role="alert">
          {props.error}
        </p>
      ) : null}
    </div>
  );
}

export function SqlImportPreview(props: { fileName: string; byteLength: number; lineHint?: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border-subtle)] bg-[var(--color-bg)] px-4 py-3 text-left shadow-[var(--shadow-soft)]">
      <div className="text-[length:var(--text-label)] font-medium uppercase tracking-wide text-[var(--color-muted-fg)]">
        Ficheiro selecionado
      </div>
      <div className="mt-1 truncate font-mono text-[length:var(--text-body)] text-[var(--color-fg)]">{props.fileName}</div>
      <div className="mt-1 text-[length:var(--text-label)] text-[var(--color-muted-fg)]">{formatBytes(props.byteLength)}</div>
      {props.lineHint ? (
        <p className="mt-2 border-t border-[var(--color-border-subtle)] pt-2 font-mono text-[11px] leading-relaxed text-[var(--color-muted-fg)]">
          {props.lineHint}
        </p>
      ) : null}
    </div>
  );
}

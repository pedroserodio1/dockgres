import type { MetadataColumn } from "../services/api";
import { cn } from "../lib/cn";
import { getGridEditorKind } from "../lib/gridEditorKind";
import {
  stringifyGridCell,
  toDateInputValue,
  toDatetimeLocalInputValue,
  toTimeInputValue
} from "../lib/gridCellParse";

const cellInputClass =
  "w-full min-w-[140px] min-h-[32px] rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-2.5 py-1.5 font-[family-name:var(--font-result-cell)] text-[13px] leading-snug text-[var(--color-fg)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--color-muted-fg)] focus:border-[var(--color-primary)]/55 focus:ring-2 focus:ring-[var(--color-primary)]/20 dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)]";

type Props = {
  meta: MetadataColumn;
  value: unknown;
  onChange: (next: unknown) => void;
  "aria-label": string;
};

export function GridEditCell(props: Props) {
  const { meta, value, onChange } = props;
  const kind = getGridEditorKind(meta);

  if (kind === "boolean") {
    const empty = value === null || value === undefined || value === "";
    const isTrue = value === true || (!empty && String(value).toLowerCase() === "true");
    const isFalse = value === false || (!empty && String(value).toLowerCase() === "false");
    const sel = empty ? "" : isTrue ? "true" : isFalse ? "false" : "";
    return (
      <select
        className={cn(cellInputClass)}
        value={sel}
        aria-label={props["aria-label"]}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "") {
            onChange(meta.isNullable ? null : false);
          } else {
            onChange(v === "true");
          }
        }}
      >
        {meta.isNullable ? <option value="">null</option> : null}
        <option value="true">true</option>
        <option value="false">false</option>
      </select>
    );
  }

  if (kind === "enum" && meta.enumLabels?.length) {
    const raw =
      value === null || value === undefined ? "" : typeof value === "string" ? value : stringifyGridCell(value);
    const inList = raw === "" || meta.enumLabels.includes(raw);
    return (
      <select
        className={cn(cellInputClass)}
        value={raw}
        aria-label={props["aria-label"]}
        onChange={(e) => {
          const v = e.target.value;
          if (v === "" && meta.isNullable) {
            onChange(null);
          } else if (v !== "") {
            onChange(v);
          }
        }}
      >
        {!inList && raw !== "" ? <option value={raw}>{raw}</option> : null}
        {meta.isNullable ? <option value="">null</option> : null}
        {meta.enumLabels.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    );
  }

  if (kind === "date") {
    return (
      <input
        type="date"
        className={cn(cellInputClass)}
        value={toDateInputValue(value)}
        aria-label={props["aria-label"]}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  if (kind === "datetime") {
    return (
      <input
        type="datetime-local"
        className={cn(cellInputClass)}
        value={toDatetimeLocalInputValue(value)}
        aria-label={props["aria-label"]}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  if (kind === "time") {
    return (
      <input
        type="time"
        step={1}
        className={cn(cellInputClass)}
        value={toTimeInputValue(value)}
        aria-label={props["aria-label"]}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }

  if (kind === "integer") {
    return (
      <input
        type="number"
        step={1}
        className={cn(cellInputClass)}
        value={stringifyGridCell(value)}
        aria-label={props["aria-label"]}
        onChange={(e) => {
          const r = e.target.value;
          if (r === "") {
            onChange(meta.isNullable ? null : r);
          } else {
            onChange(Number(r));
          }
        }}
      />
    );
  }

  if (kind === "decimal") {
    return (
      <input
        type="number"
        step="any"
        className={cn(cellInputClass)}
        value={stringifyGridCell(value)}
        aria-label={props["aria-label"]}
        onChange={(e) => {
          const r = e.target.value;
          if (r === "") {
            onChange(meta.isNullable ? null : r);
          } else {
            onChange(Number(r));
          }
        }}
      />
    );
  }

  return (
    <input
      type="text"
      className={cn(cellInputClass)}
      value={stringifyGridCell(value)}
      aria-label={props["aria-label"]}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

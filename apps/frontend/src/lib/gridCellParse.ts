import type { MetadataColumn } from "../services/api";
import { getGridEditorKind } from "./gridEditorKind";

export function parseGridCellInput(
  raw: string,
  meta: MetadataColumn
): { ok: true; value: unknown } | { ok: false; message: string } {
  const t = raw.trim();
  if (t === "") {
    if (meta.isNullable) {
      return { ok: true, value: null };
    }
    return { ok: false, message: `${meta.columnName} não pode ser vazio.` };
  }

  const dt = meta.dataType.toLowerCase();

  if (meta.enumLabels && meta.enumLabels.length > 0) {
    if (!meta.enumLabels.includes(t)) {
      return {
        ok: false,
        message: `${meta.columnName}: escolha um valor do enum.`
      };
    }
    return { ok: true, value: t };
  }

  if (dt.includes("bool")) {
    const lower = t.toLowerCase();
    if (lower === "true" || lower === "t" || lower === "yes" || lower === "1") {
      return { ok: true, value: true };
    }
    if (lower === "false" || lower === "f" || lower === "no" || lower === "0") {
      return { ok: true, value: false };
    }
    return { ok: false, message: `${meta.columnName}: valor booleano inválido.` };
  }

  if (dt === "date") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
      return { ok: true, value: t };
    }
    return {
      ok: false,
      message: `${meta.columnName}: data inválida (use AAAA-MM-DD).`
    };
  }

  if (dt.includes("timestamp")) {
    const spaced = t.includes("T") ? t.replace("T", " ") : t;
    const m = spaced.match(
      /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(?::(\d{2}))?(?:\.\d+)?/
    );
    if (m) {
      const sec = m[3] ?? "00";
      const normalized = `${m[1]} ${m[2]}:${sec}`;
      return { ok: true, value: normalized };
    }
    const d = new Date(t);
    if (!Number.isNaN(d.getTime())) {
      const pad = (n: number) => String(n).padStart(2, "0");
      const normalized = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      return { ok: true, value: normalized };
    }
    return {
      ok: false,
      message: `${meta.columnName}: data/hora inválida.`
    };
  }

  if (
    dt === "time without time zone" ||
    dt === "time with time zone" ||
    (dt.startsWith("time") && !dt.includes("stamp"))
  ) {
    if (/^\d{2}:\d{2}(:\d{2})?$/.test(t)) {
      return { ok: true, value: t };
    }
    return { ok: false, message: `${meta.columnName}: hora inválida.` };
  }

  if (
    dt.includes("int") ||
    dt.includes("serial") ||
    dt.includes("decimal") ||
    dt.includes("numeric") ||
    dt.includes("double") ||
    dt.includes("real") ||
    dt.includes("float") ||
    dt.includes("money") ||
    dt === "smallint" ||
    dt === "bigint"
  ) {
    const n = Number(t);
    if (Number.isNaN(n)) {
      return { ok: false, message: `${meta.columnName}: número inválido.` };
    }
    return { ok: true, value: n };
  }

  return { ok: true, value: t };
}

export function prepareGridCellForUpdate(
  value: unknown,
  meta: MetadataColumn
): { ok: true; value: unknown } | { ok: false; message: string } {
  const isEmpty =
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "");

  if (isEmpty) {
    if (meta.isNullable) {
      return { ok: true, value: null };
    }
    return { ok: false, message: `${meta.columnName} não pode ser vazio.` };
  }

  const kind = getGridEditorKind(meta);

  if (kind === "boolean" && typeof value === "boolean") {
    return { ok: true, value };
  }

  if (kind === "enum" && meta.enumLabels?.length) {
    const s = typeof value === "string" ? value.trim() : stringifyGridCell(value).trim();
    if (meta.enumLabels.includes(s)) {
      return { ok: true, value: s };
    }
    return {
      ok: false,
      message: `${meta.columnName}: valor não pertence ao enum.`
    };
  }

  return parseGridCellInput(stringifyGridCell(value), meta);
}

export function stringifyGridCell(v: unknown): string {
  if (v === null || v === undefined) {
    return "";
  }
  if (typeof v === "object") {
    return JSON.stringify(v);
  }
  return String(v);
}

export function toDateInputValue(v: unknown): string {
  if (v == null || v === "") {
    return "";
  }
  if (typeof v === "string") {
    const m = v.match(/^(\d{4}-\d{2}-\d{2})/);
    return m ? m[1]! : "";
  }
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    const y = v.getFullYear();
    const mo = String(v.getMonth() + 1).padStart(2, "0");
    const d = String(v.getDate()).padStart(2, "0");
    return `${y}-${mo}-${d}`;
  }
  return "";
}

export function toDatetimeLocalInputValue(v: unknown): string {
  if (v == null || v === "") {
    return "";
  }
  const d =
    v instanceof Date ? v : new Date(typeof v === "string" || typeof v === "number" ? v : String(v));
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${mo}-${day}T${h}:${min}`;
}

export function toTimeInputValue(v: unknown): string {
  if (v == null || v === "") {
    return "";
  }
  const s = String(v).trim();
  const m = s.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) {
    return "";
  }
  const hh = m[1]!.padStart(2, "0");
  const mm = m[2]!;
  if (m[3] != null) {
    return `${hh}:${mm}:${m[3]}`;
  }
  return `${hh}:${mm}`;
}

export function gridCellValuesDiffer(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return false;
  }
  if (a === null || a === undefined) {
    return b !== null && b !== undefined && String(b) !== "";
  }
  if (b === null || b === undefined) {
    return true;
  }
  if (typeof a === typeof b) {
    return a !== b;
  }
  const sa = String(a).trim();
  const sb = String(b).trim();
  if (sa === sb) {
    return false;
  }
  const na = Number(sa);
  const nb = Number(sb);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na === nb) {
    return false;
  }
  return true;
}

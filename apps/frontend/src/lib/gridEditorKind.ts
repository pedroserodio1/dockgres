import type { MetadataColumn } from "../services/api";

export type GridEditorKind =
  | "text"
  | "integer"
  | "decimal"
  | "date"
  | "time"
  | "datetime"
  | "boolean"
  | "enum";

export function getGridEditorKind(meta: MetadataColumn): GridEditorKind {
  const labels = meta.enumLabels;
  if (labels && labels.length > 0) {
    return "enum";
  }

  const dt = meta.dataType.toLowerCase();

  if (dt.includes("bool")) {
    return "boolean";
  }
  if (dt === "date") {
    return "date";
  }
  if (dt.includes("timestamp")) {
    return "datetime";
  }
  if (
    dt === "time without time zone" ||
    dt === "time with time zone" ||
    (dt.startsWith("time") && !dt.includes("stamp"))
  ) {
    return "time";
  }

  if (
    dt.includes("int") ||
    dt.includes("serial") ||
    dt === "smallint" ||
    dt === "bigint"
  ) {
    return "integer";
  }

  if (
    dt.includes("decimal") ||
    dt.includes("numeric") ||
    dt.includes("double") ||
    dt.includes("real") ||
    dt.includes("float") ||
    dt.includes("money")
  ) {
    return "decimal";
  }

  return "text";
}

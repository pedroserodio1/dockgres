/** Contexto heurístico para ordenar sugestões SQL (PostgreSQL). */
export type SqlCompletionContext = "select_list" | "from_join" | "where_having" | "order_group" | "generic";

const JOIN_LEADING = new Set([
  "JOIN",
  "INNER",
  "LEFT",
  "RIGHT",
  "FULL",
  "CROSS",
  "OUTER",
  "NATURAL"
]);

/** Remove comentários SQL e literais de string para análise aproximada do contexto. */
export function stripCommentsAndStringsForContext(sql: string): string {
  let s = sql;
  // block comments /* */
  s = s.replace(/\/\*[\s\S]*?\*\//g, " ");
  // line comments --
  s = s.replace(/--[^\n]*/g, " ");
  // single-quoted strings (escapes '' dentro da string)
  s = s.replace(/'(?:[^'\\]|'')*'/g, " ");
  // double-quoted identifiers — tratar como token opaco
  s = s.replace(/"(?:[^"\\]|"")*"/g, " ");
  // dollar-quoted $$ ... $$ simplificado (funções)
  s = s.replace(/\$[^$]*\$[\s\S]*?\$[^$]*\$/g, " ");
  return s;
}

function tokenize(sql: string): string[] {
  const t = sql.trim();
  if (!t) return [];
  return t.split(/[\s,();]+/).filter(Boolean);
}

type ParseState =
  | "out"
  | "select_list"
  | "from_clause"
  | "join_expect_table"
  | "where_clause"
  | "group_clause"
  | "order_clause"
  | "having_clause";

/**
 * Infere o contexto a partir do texto antes do cursor.
 * O texto deve excluir o token parcial em digitação (fornecido pelo caller ao usar o modelo do editor).
 */
export function inferSqlCompletionContext(textBeforeCursor: string): SqlCompletionContext {
  const stripped = stripCommentsAndStringsForContext(textBeforeCursor.trimEnd());
  const tokens = tokenize(stripped).map((x) => x.toUpperCase());
  if (tokens.length === 0) return "generic";

  let state: ParseState = "out";
  let i = 0;

  const peekGroupBy = (idx: number) =>
    tokens[idx] === "GROUP" && tokens[idx + 1] === "BY";
  const peekOrderBy = (idx: number) =>
    tokens[idx] === "ORDER" && tokens[idx + 1] === "BY";

  while (i < tokens.length) {
    const t = tokens[i];

    if (state === "out") {
      if (t === "SELECT" || t === "WITH") state = "select_list";
      else if (t === "INSERT") state = "out"; // evitar confundir SELECT dentro de VALUES
      else if (t === "UPDATE" || t === "DELETE") state = "where_clause";
      i++;
      continue;
    }

    if (state === "select_list") {
      if (t === "FROM") {
        state = "from_clause";
        i++;
        continue;
      }
      if (t === "WHERE") {
        state = "where_clause";
        i++;
        continue;
      }
      if (peekGroupBy(i)) {
        state = "group_clause";
        i += 2;
        continue;
      }
      if (peekOrderBy(i)) {
        state = "order_clause";
        i += 2;
        continue;
      }
      if (t === "HAVING") {
        state = "having_clause";
        i++;
        continue;
      }
      if (t === "UNION" || t === "INTERSECT" || t === "EXCEPT") {
        state = "out";
        i++;
        continue;
      }
      i++;
      continue;
    }

    if (state === "from_clause") {
      if (JOIN_LEADING.has(t) || t === "JOIN") {
        state = "join_expect_table";
        i++;
        continue;
      }
      if (t === "ON") {
        state = "where_clause";
        i++;
        continue;
      }
      if (t === "WHERE") {
        state = "where_clause";
        i++;
        continue;
      }
      if (peekGroupBy(i)) {
        state = "group_clause";
        i += 2;
        continue;
      }
      if (peekOrderBy(i)) {
        state = "order_clause";
        i += 2;
        continue;
      }
      if (t === "HAVING") {
        state = "having_clause";
        i++;
        continue;
      }
      if (t === "LIMIT" || t === "OFFSET" || t === "FETCH") {
        i++;
        continue;
      }
      i++;
      continue;
    }

    if (state === "join_expect_table") {
      if (t === "ON") {
        state = "where_clause";
        i++;
        continue;
      }
      if (JOIN_LEADING.has(t) || t === "JOIN") {
        i++;
        continue;
      }
      if (t === "WHERE") {
        state = "where_clause";
        i++;
        continue;
      }
      i++;
      continue;
    }

    if (state === "where_clause" || state === "having_clause") {
      if (peekGroupBy(i)) {
        state = "group_clause";
        i += 2;
        continue;
      }
      if (peekOrderBy(i)) {
        state = "order_clause";
        i += 2;
        continue;
      }
      if (t === "HAVING" && state === "where_clause") {
        state = "having_clause";
        i++;
        continue;
      }
      i++;
      continue;
    }

    if (state === "group_clause") {
      if (peekOrderBy(i)) {
        state = "order_clause";
        i += 2;
        continue;
      }
      if (t === "HAVING") {
        state = "having_clause";
        i++;
        continue;
      }
      i++;
      continue;
    }

    if (state === "order_clause") {
      i++;
      continue;
    }

    i++;
  }

  switch (state) {
    case "select_list":
      return "select_list";
    case "from_clause":
    case "join_expect_table":
      return "from_join";
    case "where_clause":
    case "having_clause":
      return "where_having";
    case "group_clause":
    case "order_clause":
      return "order_group";
    default:
      return "generic";
  }
}

import type * as Monaco from "monaco-editor";

import type { MetadataSchemaFull } from "../../services/api";
import {
  POSTGRES_BUILTIN_FUNCTIONS,
  POSTGRES_SQL_KEYWORDS,
  POSTGRES_SQL_SNIPPETS
} from "./postgresSqlCompletionData";
import { inferSqlCompletionContext } from "./sqlCompletionContext";
import type { SqlCompletionContext } from "./sqlCompletionContext";

function quoteIdent(id: string): string {
  return `"${id.replaceAll('"', '""')}"`;
}

/** Texto antes do cursor sem o identificador parcial (compatível com inferSqlCompletionContext). */
function getTextBeforeCursorForInference(
  model: Monaco.editor.ITextModel,
  position: Monaco.Position,
  partialWord: string
): string {
  let acc = "";
  for (let ln = 1; ln < position.lineNumber; ln++) {
    acc += model.getLineContent(ln) + "\n";
  }
  const line = model.getLineContent(position.lineNumber);
  const lineBefore = line.slice(0, position.column - 1);
  const withoutPartial =
    partialWord.length > 0 ? lineBefore.slice(0, Math.max(0, lineBefore.length - partialWord.length)) : lineBefore;
  acc += withoutPartial;
  return acc;
}

type CatalogKind = "schema" | "table" | "column" | "view" | "func" | "enum_label";

function rankForCatalog(ctx: SqlCompletionContext, kind: CatalogKind): string {
  const tier = (() => {
    switch (ctx) {
      case "from_join":
        if (kind === "table" || kind === "view" || kind === "schema") return "01";
        if (kind === "func") return "06";
        if (kind === "column") return "18";
        if (kind === "enum_label") return "12";
        return "10";
      case "select_list":
        if (kind === "column") return "01";
        if (kind === "func") return "02";
        if (kind === "enum_label") return "04";
        if (kind === "table" || kind === "view" || kind === "schema") return "17";
        return "08";
      case "where_having":
        if (kind === "column") return "01";
        if (kind === "enum_label") return "03";
        if (kind === "func") return "04";
        if (kind === "table" || kind === "view") return "14";
        return "08";
      case "order_group":
        if (kind === "column") return "01";
        if (kind === "enum_label") return "05";
        return "08";
      default:
        return "06";
    }
  })();
  return tier;
}

function rankKeyword(ctx: SqlCompletionContext): string {
  switch (ctx) {
    case "from_join":
      return "03";
    case "select_list":
      return "05";
    case "where_having":
      return "02";
    case "order_group":
      return "02";
    default:
      return "04";
  }
}

function rankBuiltin(ctx: SqlCompletionContext): string {
  switch (ctx) {
    case "select_list":
    case "where_having":
    case "order_group":
      return "03";
    default:
      return "07";
  }
}

function rankSnippet(ctx: SqlCompletionContext): string {
  switch (ctx) {
    case "generic":
      return "03";
    default:
      return "08";
  }
}

export function registerDockgresSqlCompletion(
  monaco: typeof Monaco,
  getSchemas: () => MetadataSchemaFull[]
): Monaco.IDisposable {
  const snippetRule = monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet;

  return monaco.languages.registerCompletionItemProvider("sql", {
    triggerCharacters: [".", '"', "("],
    provideCompletionItems(model, position) {
      const schemas = getSchemas();
      const word = model.getWordUntilPosition(position);
      const range: Monaco.IRange = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn
      };
      const prefix = word.word.toLowerCase();
      const suggestions: Monaco.languages.CompletionItem[] = [];

      const ctx = inferSqlCompletionContext(getTextBeforeCursorForInference(model, position, word.word));

      const matches = (label: string) =>
        !prefix || label.toLowerCase().startsWith(prefix) || label.toLowerCase().includes(prefix);

      const catalogFuncNames = new Set<string>();
      for (const s of schemas) {
        for (const f of s.functions) {
          catalogFuncNames.add(f.functionName.toLowerCase());
        }
      }

      for (const kw of POSTGRES_SQL_KEYWORDS) {
        if (!matches(kw)) continue;
        const rk = rankKeyword(ctx);
        suggestions.push({
          label: kw,
          kind: monaco.languages.CompletionItemKind.Keyword,
          insertText: kw,
          range,
          detail: "keyword",
          sortText: `${rk}_kw_${kw}`
        });
      }

      for (const sn of POSTGRES_SQL_SNIPPETS) {
        if (!matches(sn.label)) continue;
        suggestions.push({
          label: sn.label,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: sn.insertText,
          insertTextRules: snippetRule,
          range,
          documentation: sn.documentation,
          detail: sn.detail ?? "snippet",
          sortText: `${rankSnippet(ctx)}_sn_${sn.label}`
        });
      }

      for (const b of POSTGRES_BUILTIN_FUNCTIONS) {
        if (catalogFuncNames.has(b.name.replace(/\(.*/, "").toLowerCase())) continue;
        if (!matches(b.name)) continue;
        const rb = rankBuiltin(ctx);
        suggestions.push({
          label: b.name,
          kind: monaco.languages.CompletionItemKind.Function,
          insertText: b.insert,
          insertTextRules: snippetRule,
          range,
          detail: b.detail ?? "built-in",
          sortText: `${rb}_bi_${b.name}`
        });
      }

      for (const s of schemas) {
        if (matches(s.schemaName)) {
          const rk = rankForCatalog(ctx, "schema");
          suggestions.push({
            label: s.schemaName,
            kind: monaco.languages.CompletionItemKind.Module,
            insertText: quoteIdent(s.schemaName),
            range,
            detail: "schema",
            sortText: `${rk}_sc_${s.schemaName}`
          });
        }

        for (const e of s.enums) {
          const enumDetail = `enum · ${e.typeName}`;
          for (const lab of e.labels) {
            if (!matches(lab)) continue;
            const rk = rankForCatalog(ctx, "enum_label");
            suggestions.push({
              label: lab,
              kind: monaco.languages.CompletionItemKind.EnumMember,
              insertText: `'${lab.replaceAll("'", "''")}'`,
              range,
              detail: enumDetail,
              sortText: `${rk}_en_${e.typeName}_${lab}`
            });
          }
        }

        for (const t of s.tables) {
          const fq = `${s.schemaName}.${t.tableName}`;
          if (matches(t.tableName) || matches(fq)) {
            const rk = rankForCatalog(ctx, "table");
            suggestions.push({
              label: t.tableName,
              kind: monaco.languages.CompletionItemKind.Class,
              insertText: `${quoteIdent(s.schemaName)}.${quoteIdent(t.tableName)}`,
              range,
              detail: `table · ${s.schemaName}`,
              sortText: `${rk}_tb_${fq}`
            });
          }
          for (const c of t.columns) {
            if (matches(c.columnName)) {
              const rk = rankForCatalog(ctx, "column");
              suggestions.push({
                label: c.columnName,
                kind: monaco.languages.CompletionItemKind.Field,
                insertText: quoteIdent(c.columnName),
                range,
                detail: `${t.tableName} (${c.dataType})`,
                sortText: `${rk}_col_${t.tableName}_${c.columnName}`
              });
            }
          }
        }

        for (const v of s.views) {
          if (matches(v.viewName)) {
            const rk = rankForCatalog(ctx, "view");
            suggestions.push({
              label: v.viewName,
              kind: monaco.languages.CompletionItemKind.Interface,
              insertText: `${quoteIdent(s.schemaName)}.${quoteIdent(v.viewName)}`,
              range,
              detail: `view · ${s.schemaName}`,
              sortText: `${rk}_vw_${s.schemaName}.${v.viewName}`
            });
          }
          for (const c of v.columns) {
            if (matches(c.columnName)) {
              const rk = rankForCatalog(ctx, "column");
              suggestions.push({
                label: `${v.viewName}.${c.columnName}`,
                kind: monaco.languages.CompletionItemKind.Field,
                insertText: quoteIdent(c.columnName),
                range,
                detail: `view ${v.viewName} (${c.dataType})`,
                sortText: `${rk}_vc_${v.viewName}_${c.columnName}`
              });
            }
          }
        }

        for (const f of s.functions) {
          const sig = `${f.functionName}(${f.identityArgs})`;
          if (matches(f.functionName) || matches(sig)) {
            const rk = rankForCatalog(ctx, "func");
            suggestions.push({
              label: sig,
              kind: monaco.languages.CompletionItemKind.Function,
              insertText: `${quoteIdent(s.schemaName)}.${f.functionName}(${f.identityArgs})`,
              range,
              detail: f.resultType || "function",
              sortText: `${rk}_fn_${sig}`
            });
          }
        }
      }

      return { suggestions };
    }
  });
}

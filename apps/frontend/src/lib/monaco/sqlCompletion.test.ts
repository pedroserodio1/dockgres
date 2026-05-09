import { describe, expect, it, vi } from "vitest";

import { registerDockgresSqlCompletion } from "./sqlCompletion";

function minimalMonaco() {
  const InsertAsSnippet = 4;
  return {
    languages: {
      registerCompletionItemProvider: vi.fn().mockReturnValue({ dispose: vi.fn() }),
      CompletionItemInsertTextRule: { InsertAsSnippet },
      CompletionItemKind: {
        Keyword: 1,
        Snippet: 2,
        Function: 3,
        Module: 4,
        Class: 5,
        Field: 6,
        Interface: 7,
        EnumMember: 8
      }
    },
    editor: {}
  };
}

describe("registerDockgresSqlCompletion", () => {
  it("registra provider e retorna disposable", () => {
    const monaco = minimalMonaco();
    const register = monaco.languages.registerCompletionItemProvider;

    const d = registerDockgresSqlCompletion(monaco as never, () => []);
    d.dispose();
    expect(register).toHaveBeenCalledWith("sql", expect.any(Object));
  });

  it("inclui keywords, snippet e built-in no payload", () => {
    const monaco = minimalMonaco();
    const captured: {
      triggerCharacters?: string[];
      provideCompletionItems?: (m: unknown, p: unknown) => { suggestions: Array<{ kind: number }> };
    } = {};
    monaco.languages.registerCompletionItemProvider.mockImplementation((_lang: string, opts: typeof captured) => {
      Object.assign(captured, opts);
      return { dispose: vi.fn() };
    });

    registerDockgresSqlCompletion(monaco as never, () => []);

    expect(captured.triggerCharacters).toContain("(");
    expect(typeof captured.provideCompletionItems).toBe("function");

    const model = {
      getLineContent: (ln: number) => (ln === 1 ? "SELECT " : ""),
      getWordUntilPosition: () => ({ word: "", startColumn: 8, endColumn: 8 })
    };
    const position = { lineNumber: 1, column: 8 };

    const result = captured.provideCompletionItems!(model, position);

    const kinds = result.suggestions.map((s) => s.kind);
    const mk = monaco.languages.CompletionItemKind;
    expect(kinds).toContain(mk.Keyword);
    expect(kinds).toContain(mk.Snippet);
    expect(kinds).toContain(mk.Function);
  });

  it("insere enums e ranqueia catálogo em SELECT", () => {
    const monaco = minimalMonaco();
    const captured: {
      provideCompletionItems?: (m: unknown, p: unknown) => {
        suggestions: Array<{ label: string; kind: number; sortText?: string }>;
      };
    } = {};
    monaco.languages.registerCompletionItemProvider.mockImplementation((_lang: string, opts: typeof captured) => {
      captured.provideCompletionItems = opts.provideCompletionItems;
      return { dispose: vi.fn() };
    });

    registerDockgresSqlCompletion(monaco as never, () => [
      {
        schemaName: "public",
        tables: [],
        views: [],
        functions: [],
        enums: [{ typeName: "status_t", labels: ["active", "inactive"] }]
      }
    ]);

    const line = "SELECT active";
    const model = {
      getLineContent: (ln: number) => (ln === 1 ? line : ""),
      getWordUntilPosition: () => ({ word: "active", startColumn: 8, endColumn: 14 })
    };
    const position = { lineNumber: 1, column: 14 };

    const result = captured.provideCompletionItems!(model, position);
    const enumSugg = result.suggestions.find((s) => s.label === "active");

    expect(enumSugg).toBeDefined();
    expect(enumSugg!.kind).toBe(monaco.languages.CompletionItemKind.EnumMember);
    expect(enumSugg!.sortText).toMatch(/^04_/);
  });
});

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import Editor from "@monaco-editor/react";
import type { editor as MonacoEditor } from "monaco-editor";
import type { MetadataSchemaFull } from "../services/api";
import { SqlEditorToolbar } from "./SqlEditorToolbar";
import { registerDockgresSqlCompletion } from "../lib/monaco/sqlCompletion";
import { registerDockgresThemes } from "../lib/monaco/registerDockgresThemes";

export type SqlEditorPanelHandle = {
  insertSnippet: (text: string) => void;
};

type Props = {
  query: string;
  onChangeQuery: (value: string) => void;
  onExecute: () => void;
  onValidate: () => void;
  onHistory: () => void;
  onSnippets: () => void;
  onFavorites: () => void;
  onSaveFavorite: () => void;
  isRunning: boolean;
  isValidating: boolean;
  fontSize: number;
  wordWrap: "on" | "off";
  themeMode: "dark" | "light";
  tabTitle?: string;
  /** Troca com a aba para remontar o Monaco quando necessário */
  editorInstanceKey?: string;
  /** Catálogo da conexão ativa para autocomplete SQL */
  sqlCompletionSchemas?: MetadataSchemaFull[];
};

export const SqlEditorPanel = forwardRef<SqlEditorPanelHandle, Props>(function SqlEditorPanel(props, ref) {
  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const sqlCatalogRef = useRef<MetadataSchemaFull[]>([]);
  sqlCatalogRef.current = props.sqlCompletionSchemas ?? [];
  const sqlCompletionDisposableRef = useRef<{ dispose: () => void } | null>(null);

  useEffect(() => {
    return () => {
      sqlCompletionDisposableRef.current?.dispose();
      sqlCompletionDisposableRef.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    insertSnippet: (text: string) => {
      const ed = editorRef.current;
      if (!ed) return;
      const selection = ed.getSelection();
      if (!selection) return;
      ed.executeEdits("snippet", [{ range: selection, text, forceMoveMarkers: true }]);
      ed.focus();
    }
  }));

  const title = props.tabTitle ?? "Query";
  const monacoTheme = props.themeMode === "dark" ? "dockgres-dark" : "dockgres-light";

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
      <SqlEditorToolbar
        title={title}
        onExecute={props.onExecute}
        onValidate={props.onValidate}
        onHistory={props.onHistory}
        onSnippets={props.onSnippets}
        onFavorites={props.onFavorites}
        onSaveFavorite={props.onSaveFavorite}
        isRunning={props.isRunning}
        isValidating={props.isValidating}
      />
      <div className="min-h-0 flex-1 font-mono">
        <Editor
          key={props.editorInstanceKey ?? "editor"}
          height="100%"
          defaultLanguage="sql"
          value={props.query}
          onChange={(value) => props.onChangeQuery(value ?? "")}
          theme={monacoTheme}
          options={{
            minimap: { enabled: false },
            fontSize: props.fontSize,
            fontFamily: "JetBrains Mono, ui-monospace, monospace",
            fontLigatures: true,
            wordWrap: props.wordWrap,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 12, bottom: 16 },
            cursorBlinking: "smooth",
            cursorSmoothCaretAnimation: "on",
            smoothScrolling: true,
            renderLineHighlight: "line",
            overviewRulerLanes: 0,
            hideCursorInOverviewRuler: true,
            quickSuggestions: { other: true, comments: false, strings: false },
            suggestOnTriggerCharacters: true,
            tabCompletion: "on",
            scrollbar: {
              verticalScrollbarSize: 10,
              horizontalScrollbarSize: 10,
              vertical: "auto",
              horizontal: "auto",
              useShadows: false
            }
          }}
          beforeMount={(monaco) => registerDockgresThemes(monaco)}
          onMount={(editorInstance, monaco) => {
            editorRef.current = editorInstance;
            sqlCompletionDisposableRef.current?.dispose();
            sqlCompletionDisposableRef.current = registerDockgresSqlCompletion(monaco, () => sqlCatalogRef.current);
            monaco.editor.setTheme(monacoTheme);
            editorInstance.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, props.onExecute);
          }}
        />
      </div>
    </section>
  );
});

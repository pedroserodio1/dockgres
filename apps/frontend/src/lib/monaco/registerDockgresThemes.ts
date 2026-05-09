import type * as Monaco from "monaco-editor";

/**
 * Temas alinhados a `index.css` (dark / light). Base herdada do VS para tokens SQL.
 */
export function registerDockgresThemes(monaco: typeof Monaco): void {
  monaco.editor.defineTheme("dockgres-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#131722",
      "editor.foreground": "#e8eaef",
      "editorCursor.foreground": "#c4b5fd",
      "editorLineNumber.foreground": "#5c6578",
      "editorLineNumber.activeForeground": "#a8b4cc",
      "editor.lineHighlightBackground": "#1b213066",
      "editor.selectionBackground": "#8b5cf644",
      "editor.inactiveSelectionBackground": "#8b5cf628",
      "editorWhitespace.foreground": "#4b5266",
      "scrollbarSlider.background": "#3f475866",
      "scrollbarSlider.hoverBackground": "#5c657899",
      "scrollbarSlider.activeBackground": "#8b5cf655"
    }
  });

  monaco.editor.defineTheme("dockgres-light", {
    base: "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": "#ffffff",
      "editor.foreground": "#18181b",
      "editorCursor.foreground": "#7c3aed",
      "editorLineNumber.foreground": "#a1a1aa",
      "editorLineNumber.activeForeground": "#52525b",
      "editor.lineHighlightBackground": "#f4f4f699",
      "editor.selectionBackground": "#7c3aed33",
      "editor.inactiveSelectionBackground": "#7c3aed18",
      "editorWhitespace.foreground": "#d4d4d8",
      "scrollbarSlider.background": "#d4d4d866",
      "scrollbarSlider.hoverBackground": "#a1a1aa99",
      "scrollbarSlider.activeBackground": "#7c3aed44"
    }
  });
}

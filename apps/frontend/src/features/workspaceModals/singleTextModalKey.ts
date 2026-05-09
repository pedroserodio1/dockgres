import type { WorkspaceTextDialog } from "./workspaceDialogTypes";

/** Chave estável para remontar `SingleTextModal` quando o diálogo muda (substitui reset por effect). */
export function singleTextModalKey(dialog: WorkspaceTextDialog | null): string {
  if (!dialog) return "idle";
  switch (dialog.kind) {
    case "renameTab":
      return `rt-${dialog.tabId}`;
    case "saveFavorite":
      return "sf";
    case "renameFavorite":
      return `rf-${dialog.id}`;
    case "favoriteFromHistory":
      return `fh-${dialog.historyEntryId}`;
  }
}

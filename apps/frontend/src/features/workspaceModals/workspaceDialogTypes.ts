export type WorkspaceTextDialog =
  | { kind: "renameTab"; tabId: string; defaultTitle: string }
  | { kind: "saveFavorite"; defaultName: string }
  | { kind: "renameFavorite"; id: string; defaultName: string }
  | { kind: "favoriteFromHistory"; sql: string; connectionId: string | null; historyEntryId: string };

export type WorkspaceConfirmDialog =
  | { kind: "deleteFavorite"; id: string }
  | { kind: "deleteSnippet"; id: string };

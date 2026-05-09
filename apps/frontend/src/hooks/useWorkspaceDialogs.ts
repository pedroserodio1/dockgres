import { useCallback, useState } from "react";
import type { WorkspaceConfirmDialog, WorkspaceTextDialog } from "../features/workspaceModals/workspaceDialogTypes";

export function useWorkspaceDialogs() {
  const [textDialog, setTextDialog] = useState<WorkspaceTextDialog | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<WorkspaceConfirmDialog | null>(null);
  const [snippetCreateOpen, setSnippetCreateOpen] = useState(false);

  const closeTextDialog = useCallback(() => setTextDialog(null), []);
  const closeConfirmDialog = useCallback(() => setConfirmDialog(null), []);

  return {
    textDialog,
    setTextDialog,
    confirmDialog,
    setConfirmDialog,
    snippetCreateOpen,
    setSnippetCreateOpen,
    closeTextDialog,
    closeConfirmDialog
  };
}

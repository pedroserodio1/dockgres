import { ConfirmModal } from "../../components/modals/ConfirmModal";
import { SingleTextModal } from "../../components/modals/SingleTextModal";
import { SnippetCreateModal } from "../../components/modals/SnippetCreateModal";
import type { WorkspaceConfirmDialog, WorkspaceTextDialog } from "./workspaceDialogTypes";
import { singleTextModalKey } from "./singleTextModalKey";

export type WorkspaceModalsHostProps = {
  textDialog: WorkspaceTextDialog | null;
  onCloseText: () => void;
  onSubmitText: (value: string) => void | Promise<void>;

  confirmDialog: WorkspaceConfirmDialog | null;
  onCloseConfirm: () => void;
  onConfirmAction: () => void | Promise<void>;

  snippetCreateOpen: boolean;
  /** Incrementar ao abrir o modal de snippet para reinicializar o formulário */
  snippetModalKey: number;
  onCloseSnippetCreate: () => void;
  onSubmitSnippet: (payload: { title: string; body: string; tags: string[] }) => void | Promise<void>;
};

function textModalCopy(dialog: WorkspaceTextDialog): { title: string; label: string; submitLabel: string } {
  switch (dialog.kind) {
    case "renameTab":
      return { title: "Renomear aba", label: "Nome da aba", submitLabel: "Guardar" };
    case "saveFavorite":
      return { title: "Salvar favorito", label: "Nome do favorito", submitLabel: "Salvar" };
    case "renameFavorite":
      return { title: "Renomear favorito", label: "Novo nome", submitLabel: "Guardar" };
    case "favoriteFromHistory":
      return { title: "Adicionar favorito", label: "Nome do favorito", submitLabel: "Favoritar" };
  }
}

function confirmCopy(dialog: WorkspaceConfirmDialog): { title: string; message: string; confirmLabel: string } {
  switch (dialog.kind) {
    case "deleteFavorite":
      return {
        title: "Remover favorito",
        message: "Esta ação não pode ser anulada. O favorito será removido permanentemente.",
        confirmLabel: "Remover"
      };
    case "deleteSnippet":
      return {
        title: "Excluir snippet",
        message: "O snippet será eliminado de forma permanente.",
        confirmLabel: "Excluir"
      };
  }
}

export function WorkspaceModalsHost(props: WorkspaceModalsHostProps) {
  const td = props.textDialog;
  const cd = props.confirmDialog;

  return (
    <>
      <SingleTextModal
        key={singleTextModalKey(td)}
        open={td !== null}
        title={td ? textModalCopy(td).title : ""}
        label={td ? textModalCopy(td).label : ""}
        defaultValue={
          td?.kind === "renameTab"
            ? td.defaultTitle
            : td?.kind === "saveFavorite"
              ? td.defaultName
              : td?.kind === "renameFavorite"
                ? td.defaultName
                : td?.kind === "favoriteFromHistory"
                  ? "Favorito"
                  : ""
        }
        submitLabel={td ? textModalCopy(td).submitLabel : "Guardar"}
        onCancel={props.onCloseText}
        onSubmit={(value) => void props.onSubmitText(value)}
      />

      <ConfirmModal
        open={cd !== null}
        title={cd ? confirmCopy(cd).title : ""}
        message={cd ? confirmCopy(cd).message : ""}
        confirmLabel={cd ? confirmCopy(cd).confirmLabel : "Confirmar"}
        variant="destructive"
        onCancel={props.onCloseConfirm}
        onConfirm={() => void props.onConfirmAction()}
      />

      <SnippetCreateModal
        key={props.snippetModalKey}
        open={props.snippetCreateOpen}
        onClose={props.onCloseSnippetCreate}
        onSubmit={(payload) => void props.onSubmitSnippet(payload)}
      />
    </>
  );
}

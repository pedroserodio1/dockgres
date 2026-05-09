import { createContext, useContext, type ReactNode } from "react";
import { useWorkspaceStoreModel } from "./workspaceStoreModel";
import type { WorkspaceStoreValue } from "./workspaceStoreTypes";

const WorkspaceStoreContext = createContext<WorkspaceStoreValue | null>(null);

type WorkspaceStoreProviderProps = {
  children: ReactNode;
};

export function WorkspaceStoreProvider(props: WorkspaceStoreProviderProps) {
  const value = useWorkspaceStoreModel();
  return <WorkspaceStoreContext.Provider value={value}>{props.children}</WorkspaceStoreContext.Provider>;
}

export function useWorkspaceStore() {
  const context = useContext(WorkspaceStoreContext);
  if (!context) throw new Error("useWorkspaceStore deve ser usado dentro de WorkspaceStoreProvider");
  return context;
}

export type { WorkspaceStoreValue } from "./workspaceStoreTypes";

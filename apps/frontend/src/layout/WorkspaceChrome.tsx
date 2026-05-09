import type { ReactNode, RefObject } from "react";
import { WorkspacePanelLayout } from "./WorkspacePanelLayout";

export type WorkspaceChromeProps = {
  rootRef: RefObject<HTMLDivElement | null>;
  sidebarWidth: number;
  resultsHeight: number;
  onLayoutCommit: (sidebarPx: number, resultsPx: number) => void;
  sidebar: ReactNode;
  editor: ReactNode;
  results: ReactNode;
};

export function WorkspaceChrome(props: WorkspaceChromeProps) {
  return (
    <WorkspacePanelLayout
      rootRef={props.rootRef}
      sidebar={props.sidebar}
      editor={props.editor}
      results={props.results}
      sidebarWidth={props.sidebarWidth}
      resultsHeight={props.resultsHeight}
      onLayoutCommit={props.onLayoutCommit}
    />
  );
}

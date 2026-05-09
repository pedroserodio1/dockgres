import type { CSSProperties, MouseEventHandler, ReactNode, RefObject } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ResizeHandle } from "../components/layout/ResizeHandle";

const SIDEBAR_MIN = 180;
const SIDEBAR_MAX = 600;
const RESULTS_MIN = 120;
const RESULTS_MAX = 700;

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export type WorkspacePanelLayoutProps = {
  rootRef: RefObject<HTMLDivElement | null>;
  sidebar: ReactNode;
  editor: ReactNode;
  results: ReactNode;
  sidebarWidth: number;
  resultsHeight: number;
  onLayoutCommit: (sidebarPx: number, resultsPx: number) => void;
};

/**
 * CSS Grid estável: sidebar | editor (1fr) | resultados (altura em px).
 * Sem react-resizable-panels — evita falhas de layout e de dependência no Docker.
 */
export function WorkspacePanelLayout(props: WorkspacePanelLayoutProps) {
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragSidebarRef = useRef(props.sidebarWidth);
  const dragResultsRef = useRef(props.resultsHeight);

  const [liveSidebar, setLiveSidebar] = useState(props.sidebarWidth);
  const [liveResults, setLiveResults] = useState(props.resultsHeight);

  useEffect(() => {
    dragSidebarRef.current = props.sidebarWidth;
    setLiveSidebar(props.sidebarWidth);
  }, [props.sidebarWidth]);

  useEffect(() => {
    dragResultsRef.current = props.resultsHeight;
    setLiveResults(props.resultsHeight);
  }, [props.resultsHeight]);

  const rawSb = Number.isFinite(liveSidebar) ? liveSidebar : props.sidebarWidth;
  const rawRh = Number.isFinite(liveResults) ? liveResults : props.resultsHeight;
  const sb = clamp(Number.isFinite(rawSb) ? rawSb : 280, SIDEBAR_MIN, SIDEBAR_MAX);
  const rh = clamp(Number.isFinite(rawRh) ? rawRh : 240, RESULTS_MIN, RESULTS_MAX);

  const scheduleCommit = useCallback(
    (sidebarPx: number, resultsPx: number) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
        props.onLayoutCommit(
          clamp(Math.round(sidebarPx), SIDEBAR_MIN, SIDEBAR_MAX),
          clamp(Math.round(resultsPx), RESULTS_MIN, RESULTS_MAX)
        );
      }, 320);
    },
    [props.onLayoutCommit]
  );

  useEffect(
    () => () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    },
    []
  );

  const startSidebarResize: MouseEventHandler<HTMLDivElement> = useCallback(
    (e) => {
      e.preventDefault();
      const onMove = (event: MouseEvent) => {
        const rect = props.rootRef.current?.getBoundingClientRect();
        if (!rect) return;
        const relativeX = event.clientX - rect.left;
        const maxWidth = Math.max(SIDEBAR_MIN + 40, rect.width - 320);
        const w = clamp(relativeX, SIDEBAR_MIN, Math.min(SIDEBAR_MAX, maxWidth));
        dragSidebarRef.current = w;
        setLiveSidebar(w);
      };
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        scheduleCommit(dragSidebarRef.current, dragResultsRef.current);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [props.rootRef, scheduleCommit]
  );

  const startResultsResize: MouseEventHandler<HTMLDivElement> = useCallback(
    (e) => {
      e.preventDefault();
      const onMove = (event: MouseEvent) => {
        const nextHeight = window.innerHeight - event.clientY;
        const h = clamp(nextHeight, RESULTS_MIN, RESULTS_MAX);
        dragResultsRef.current = h;
        setLiveResults(h);
      };
      const onUp = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        scheduleCommit(dragSidebarRef.current, dragResultsRef.current);
      };
      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
    },
    [scheduleCommit]
  );

  const rootStyle = useMemo(
    () =>
      ({
        gridTemplateColumns: `${sb}px 6px minmax(0, 1fr)`,
        gridTemplateRows: `minmax(0, 1fr) 6px ${rh}px`,
        gridTemplateAreas: `
          "sidebar sh editor"
          "sidebar sh hr"
          "sidebar sh results"
        `
      }) satisfies CSSProperties,
    [sb, rh]
  );

  return (
    <main
      ref={props.rootRef}
      className="grid h-screen w-screen overflow-hidden bg-[var(--color-bg)] text-[var(--color-fg)]"
      style={rootStyle}
    >
      <div className="min-h-0 overflow-hidden [grid-area:sidebar]">{props.sidebar}</div>

      <div className="flex min-h-0 items-stretch [grid-area:sh]">
        <ResizeHandle direction="horizontal" label="Redimensionar barra lateral" onMouseDown={startSidebarResize} />
      </div>

      <div className="flex min-h-0 min-w-0 flex-col overflow-hidden [grid-area:editor]">{props.editor}</div>

      <div className="flex min-h-0 w-full items-center [grid-area:hr]">
        <ResizeHandle direction="vertical" label="Redimensionar painel de resultados" onMouseDown={startResultsResize} />
      </div>

      <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden border-t border-[var(--color-border-subtle)] [grid-area:results]">
        <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">{props.results}</div>
      </div>
    </main>
  );
}

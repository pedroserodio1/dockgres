import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { tabResultJson } from "../features/workspaceTabs/workspaceResultLimits";
import { api, type ApiResponse, type QueryResult, type WorkspacePrefs, type WorkspaceTabDto } from "../services/api";

export type UseWorkspaceTabsParams = {
  query: string;
  result: QueryResult | null;
  setQuery: (value: string) => void;
  setResult: (value: QueryResult | null) => void;
  selectedConnectionId: string | undefined;
  setSelectedConnectionId: (value: string | undefined) => void;
  setStatusMessage: (value: string) => void;
  bootstrapDoneRef: MutableRefObject<boolean>;
};

export function useWorkspaceTabs(params: UseWorkspaceTabsParams) {
  const {
    query,
    result,
    setQuery,
    setResult,
    selectedConnectionId,
    setSelectedConnectionId,
    setStatusMessage,
    bootstrapDoneRef
  } = params;

  const [workspaceTabs, setWorkspaceTabs] = useState<WorkspaceTabDto[]>([]);
  const [activeTabId, setActiveTabId] = useState<string | undefined>();
  const activeTabIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    activeTabIdRef.current = activeTabId;
  }, [activeTabId]);

  const persistWorkspacePrefs = useCallback((connId: string | undefined, tabId: string | undefined) => {
    void api.putWorkspacePrefs({
      activeConnectionId: connId ?? null,
      activeTabId: tabId ?? null
    });
  }, []);

  const flushActiveTab = useCallback(async () => {
    const id = activeTabIdRef.current;
    if (!id) return;
    await api.patchWorkspaceTab(id, {
      sqlText: query,
      lastResultJson: tabResultJson(result),
      connectionId: selectedConnectionId ?? null
    });
  }, [query, result, selectedConnectionId]);

  const switchWorkspaceTab = useCallback(
    async (nextId: string) => {
      if (nextId === activeTabId) return;
      await flushActiveTab();
      const tab = workspaceTabs.find((t) => t.id === nextId);
      if (!tab) return;
      setActiveTabId(nextId);
      activeTabIdRef.current = nextId;
      setQuery(tab.sqlText || "");
      setSelectedConnectionId(tab.connectionId ?? undefined);
      if (tab.lastResultJson) {
        try {
          setResult(JSON.parse(tab.lastResultJson));
        } catch {
          setResult(null);
        }
      } else {
        setResult(null);
      }
      persistWorkspacePrefs(tab.connectionId ?? undefined, nextId);
    },
    [
      activeTabId,
      flushActiveTab,
      persistWorkspacePrefs,
      setQuery,
      setResult,
      setSelectedConnectionId,
      workspaceTabs
    ]
  );

  const addWorkspaceTab = useCallback(async () => {
    await flushActiveTab();
    const res = await api.createWorkspaceTab({
      title: `Query ${workspaceTabs.length + 1}`,
      sqlText: "SELECT now();",
      connectionId: selectedConnectionId ?? null
    });
    if (!res.success) return;
    setWorkspaceTabs((prev) => [...prev, res.data]);
    setActiveTabId(res.data.id);
    activeTabIdRef.current = res.data.id;
    setQuery(res.data.sqlText);
    setResult(null);
    persistWorkspacePrefs(selectedConnectionId, res.data.id);
  }, [
    flushActiveTab,
    persistWorkspacePrefs,
    selectedConnectionId,
    setQuery,
    setResult,
    workspaceTabs.length
  ]);

  const closeWorkspaceTab = useCallback(
    async (id: string) => {
      if (workspaceTabs.length <= 1) {
        setStatusMessage("Mantenha ao menos uma aba.");
        return;
      }
      const closingActive = activeTabId === id;
      const del = await api.deleteWorkspaceTab(id);
      if (!del.success) {
        setStatusMessage(`Não foi possível fechar a aba: ${del.error.message}`);
        return;
      }
      const nextTabs = workspaceTabs.filter((t) => t.id !== id);
      setWorkspaceTabs(nextTabs);
      if (closingActive) {
        const next = nextTabs[0];
        setActiveTabId(next.id);
        activeTabIdRef.current = next.id;
        setQuery(next.sqlText);
        setSelectedConnectionId(next.connectionId ?? undefined);
        if (next.lastResultJson) {
          try {
            setResult(JSON.parse(next.lastResultJson));
          } catch {
            setResult(null);
          }
        } else {
          setResult(null);
        }
        persistWorkspacePrefs(next.connectionId ?? undefined, next.id);
      }
    },
    [
      activeTabId,
      persistWorkspacePrefs,
      setQuery,
      setResult,
      setSelectedConnectionId,
      setStatusMessage,
      workspaceTabs
    ]
  );

  const initializeTabsFromBootstrap = useCallback(
    (tabsList: WorkspaceTabDto[], wpRes: ApiResponse<WorkspacePrefs>): string | undefined => {
      const wpActiveTab =
        wpRes.success &&
        wpRes.data.activeTabId &&
        tabsList.some((t) => t.id === wpRes.data.activeTabId)
          ? wpRes.data.activeTabId
          : tabsList[0]?.id;

      const activeTab = tabsList.find((t) => t.id === wpActiveTab) ?? tabsList[0];
      setWorkspaceTabs(tabsList);
      const initialTabId = activeTab?.id;
      setActiveTabId(initialTabId);
      activeTabIdRef.current = initialTabId;

      const connFromWp =
        wpRes.success && wpRes.data.activeConnectionId ? wpRes.data.activeConnectionId : undefined;
      const connId = activeTab?.connectionId ?? connFromWp ?? undefined;
      setSelectedConnectionId(connId);

      if (activeTab) {
        setQuery(activeTab.sqlText || "SELECT now();");
        if (activeTab.lastResultJson) {
          try {
            setResult(JSON.parse(activeTab.lastResultJson));
          } catch {
            setResult(null);
          }
        } else {
          setResult(null);
        }
      }

      return connId;
    },
    [setQuery, setResult, setSelectedConnectionId]
  );

  const mergePatchedTab = useCallback((tab: WorkspaceTabDto) => {
    setWorkspaceTabs((prev) => prev.map((t) => (t.id === tab.id ? tab : t)));
  }, []);

  const syncTabAfterExecute = useCallback(
    (sqlText: string, lastResultJson: string) => {
      const id = activeTabId;
      if (!id) return;
      void api.patchWorkspaceTab(id, {
        sqlText,
        lastResultJson
      });
      setWorkspaceTabs((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                ...t,
                sqlText,
                lastResultJson,
                updatedAt: new Date().toISOString()
              }
            : t
        )
      );
    },
    [activeTabId]
  );

  const syncActiveTabConnectionId = useCallback((connectionId: string | undefined | null) => {
    const refId = activeTabIdRef.current;
    if (!refId) return;
    const cid = connectionId ?? null;
    void api.patchWorkspaceTab(refId, { connectionId: cid });
    setWorkspaceTabs((prev) =>
      prev.map((t) => (t.id === refId ? { ...t, connectionId: cid } : t))
    );
  }, []);

  useEffect(() => {
    if (!bootstrapDoneRef.current || !activeTabId) {
      return;
    }
    const tabAtStart = activeTabId;
    const t = window.setTimeout(() => {
      if (activeTabIdRef.current !== tabAtStart) return;
      void api.patchWorkspaceTab(tabAtStart, { sqlText: query });
    }, 500);
    return () => window.clearTimeout(t);
  }, [query, activeTabId, bootstrapDoneRef]);

  return {
    workspaceTabs,
    activeTabId,
    activeTabIdRef,
    persistWorkspacePrefs,
    switchWorkspaceTab,
    addWorkspaceTab,
    closeWorkspaceTab,
    initializeTabsFromBootstrap,
    mergePatchedTab,
    syncTabAfterExecute,
    syncActiveTabConnectionId
  };
}

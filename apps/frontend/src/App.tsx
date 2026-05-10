import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SidebarTree } from "./components/SidebarTree";
import { SqlEditorPanel, type SqlEditorPanelHandle } from "./components/SqlEditorPanel";
import { ResultsGrid, type GridEditContext } from "./components/ResultsGrid";
import { HealthDashboard } from "./pages/HealthDashboard";
import { SettingsPage } from "./pages/SettingsPage";
import {
  api,
  exportEditorBlob,
  type PatchStoredConnectionPayload,
  type WorkspaceTabDto
} from "./services/api";
import { WorkspaceTabBar } from "./features/workspaceTabs/WorkspaceTabBar";
import { tabResultJson } from "./features/workspaceTabs/workspaceResultLimits";
import { QueryHistoryDrawer } from "./features/queryHistory/QueryHistoryDrawer";
import { SnippetsDrawer } from "./features/snippets/SnippetsDrawer";
import { FavoritesDrawer } from "./features/favorites/FavoritesDrawer";
import { SqlImportModal } from "./features/sqlImport/SqlImportModal";
import { WorkspaceModalsHost } from "./features/workspaceModals/WorkspaceModalsHost";
import { ConnectionModal } from "./features/connections/ConnectionModal";
import { CreateTableModal } from "./features/tableCrud/CreateTableModal";
import { DataImportModal } from "./features/dataImport/DataImportModal";
import { InsertRowModal } from "./features/tableCrud/InsertRowModal";
import { buildInsertDefaults, findTableFull } from "./features/tableCrud/tableMetadata";
import { useWorkspaceDialogs } from "./hooks/useWorkspaceDialogs";
import { useWorkspaceTabs } from "./hooks/useWorkspaceTabs";
import { AppShell } from "./layout/AppShell";
import { WorkspaceChrome } from "./layout/WorkspaceChrome";
import { WorkspaceGlobalActions } from "./layout/WorkspaceGlobalActions";
import { WorkspaceStoreProvider, useWorkspaceStore } from "./state/workspaceStore";
import { DEFAULT_MANUAL_CONNECTION_FORM } from "./state/workspaceDefaults";
import { useTheme } from "./theme/themeProvider";
import { appendPostgresStringLiteralHint, shouldOpenConnectionModalOnError } from "./lib/apiErrorUi";
import { resultIncludesSortColumn, visibleResultColumns } from "./lib/gridDisplayColumns";
import { isSelectableSql } from "./lib/sql/isSelectableSql";
import { inferSingleTableFromSelectable, prepareSelectableExecutionSql } from "./lib/sql/prepareSelectableGrid";
import { shouldRefreshMetadataTree } from "./lib/sql/shouldRefreshMetadataTree";
import { validateSqlLocally } from "./lib/sql/validateLocal";

/** Uma instrução única sem `;` final — alinhado ao fluxo SELECTável na grelha. */
function cleanedSqlStatement(sql: string): string {
  const trimmed = sql.trim();
  return trimmed.endsWith(";") ? trimmed.slice(0, -1).trimEnd() : trimmed;
}

function AppContent() {
  const {
    query,
    setQuery,
    isRunning,
    setIsRunning,
    isValidating,
    setIsValidating,
    isLoadingTree,
    setIsLoadingTree,
    result,
    setResult,
    metadataTree,
    setMetadataTree,
    expandedSchemas,
    setExpandedSchemas,
    expandedTables,
    setExpandedTables,
    selectedTable,
    setSelectedTable,
    showCreateTableModal,
    setShowCreateTableModal,
    showInsertModal,
    setShowInsertModal,
    showConnectionModal,
    setShowConnectionModal,
    showSettings,
    setShowSettings,
    showHealthDashboard,
    setShowHealthDashboard,
    connections,
    setConnections,
    selectedConnectionId,
    setSelectedConnectionId,
    settings,
    setSettings,
    manualConnectionForm,
    setManualConnectionForm,
    createTableSchemaName,
    setCreateTableSchemaName,
    createTableName,
    setCreateTableName,
    createTableColumns,
    setCreateTableColumns,
    insertValuesJson,
    setInsertValuesJson
  } = useWorkspaceStore();
  const { theme, setTheme } = useTheme();
  const bootstrapDoneRef = useRef(false);
  const sqlEditorRef = useRef<SqlEditorPanelHandle | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [snippetsOpen, setSnippetsOpen] = useState(false);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [importSqlOpen, setImportSqlOpen] = useState(false);
  const [showDataImportModal, setShowDataImportModal] = useState(false);
  const [resultPage, setResultPage] = useState(1);
  const [resultPageSize, setResultPageSize] = useState(50);
  const [sortColumn, setSortColumn] = useState("");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [favoritesRefreshKey, setFavoritesRefreshKey] = useState(0);
  const [snippetsRefreshKey, setSnippetsRefreshKey] = useState(0);
  const [snippetModalKey, setSnippetModalKey] = useState(0);
  const DEFAULT_TAB_STATUS = "Pronto para executar query";
  const [tabStatusById, setTabStatusById] = useState<Record<string, string>>({});
  const tabScopedStatusDispatchRef = useRef<(msg: string) => void>(() => {});
  /**
   * SQL usado para inferir schema/tabela na grelha quando há resultado paginado.
   * Ref (não state) para não perder o último SQL válido entre renders; atualizado na execução
   * e sempre que o texto atual do editor faz parse + inferência (última versão válida antes de erros de sintaxe).
   */
  const gridInferSqlRef = useRef<string | null>(null);
  const {
    textDialog,
    setTextDialog,
    confirmDialog,
    setConfirmDialog,
    snippetCreateOpen,
    setSnippetCreateOpen,
    closeTextDialog,
    closeConfirmDialog
  } = useWorkspaceDialogs();
  const [connectionFormTargetId, setConnectionFormTargetId] = useState<string>("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const [sidebarWidth, setSidebarWidth] = useState(settings.sidebarWidth);
  const [resultsHeight, setResultsHeight] = useState(settings.resultsHeight);

  useEffect(() => {
    setSidebarWidth(settings.sidebarWidth);
  }, [settings.sidebarWidth]);

  useEffect(() => {
    setResultsHeight(settings.resultsHeight);
  }, [settings.resultsHeight]);

  const layoutPersistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handlePanelLayoutCommit = useCallback((sb: number, rh: number) => {
    setSidebarWidth(sb);
    setResultsHeight(rh);
    if (layoutPersistTimerRef.current) {
      clearTimeout(layoutPersistTimerRef.current);
    }
    layoutPersistTimerRef.current = setTimeout(() => {
      layoutPersistTimerRef.current = null;
      void (async () => {
        const res = await api.putSettings({
          ...settingsRef.current,
          sidebarWidth: sb,
          resultsHeight: rh
        });
        if (res.success) {
          setSettings(res.data);
        }
      })();
    }, 400);
  }, [setSettings]);

  useEffect(
    () => () => {
      if (layoutPersistTimerRef.current) {
        clearTimeout(layoutPersistTimerRef.current);
      }
    },
    []
  );

  const {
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
  } = useWorkspaceTabs({
    query,
    result,
    setQuery,
    setResult,
    selectedConnectionId,
    setSelectedConnectionId,
    setStatusMessage: (msg) => tabScopedStatusDispatchRef.current(msg),
    bootstrapDoneRef
  });

  const setTabScopedStatus = useCallback(
    (msg: string) => {
      const id = activeTabIdRef.current;
      if (!id) return;
      setTabStatusById((prev) => ({ ...prev, [id]: msg }));
    },
    [activeTabIdRef]
  );

  useLayoutEffect(() => {
    tabScopedStatusDispatchRef.current = setTabScopedStatus;
  }, [setTabScopedStatus]);

  const statusMessage = activeTabId ? tabStatusById[activeTabId] ?? DEFAULT_TAB_STATUS : DEFAULT_TAB_STATUS;

  useEffect(() => {
    gridInferSqlRef.current = null;
  }, [activeTabId]);

  /** Mantém o snapshot de inferência alinhado ao último SQL que ainda faz parse (ex.: apaga `"` → mantém o anterior). */
  useEffect(() => {
    if (result?.page == null) {
      return;
    }
    const cleaned = cleanedSqlStatement(query);
    if (inferSingleTableFromSelectable(cleaned) != null) {
      gridInferSqlRef.current = cleaned;
    }
  }, [query, result]);

  useEffect(() => {
    setTheme(settings.theme);
  }, [settings.theme, setTheme]);

  const loadMetadataTree = async (overrideConnectionId?: string) => {
    setIsLoadingTree(true);
    const connectionId =
      overrideConnectionId !== undefined ? overrideConnectionId : selectedConnectionId;
    const response = await api.metadataTreeFull(connectionId);
    if (response.success) {
      setMetadataTree(response.data.schemas);
      setExpandedSchemas(
        response.data.schemas.reduce<Record<string, boolean>>((acc, schema) => {
          acc[schema.schemaName] = true;
          return acc;
        }, {})
      );
    } else {
      setTabScopedStatus(`Erro ao carregar árvore: ${response.error.message}`);
    }
    setIsLoadingTree(false);
  };

  const renameWorkspaceTab = (tabId: string) => {
    const current = workspaceTabs.find((t) => t.id === tabId);
    setTextDialog({
      kind: "renameTab",
      tabId,
      defaultTitle: current?.title ?? ""
    });
  };

  const submitWorkspaceTextDialog = async (value: string) => {
    const td = textDialog;
    if (!td) {
      return;
    }
    switch (td.kind) {
      case "renameTab": {
        const res = await api.patchWorkspaceTab(td.tabId, { title: value });
        if (res.success) {
          mergePatchedTab(res.data);
        }
        break;
      }
      case "saveFavorite": {
        await api.createFavoriteQuery({
          name: value,
          sqlText: query,
          connectionId: selectedConnectionId ?? null
        });
        setTabScopedStatus("Favorito guardado.");
        break;
      }
      case "renameFavorite": {
        await api.patchFavoriteQuery(td.id, { name: value });
        setFavoritesRefreshKey((k) => k + 1);
        break;
      }
      case "favoriteFromHistory": {
        await api.createFavoriteQuery({
          name: value,
          sqlText: td.sql,
          connectionId: td.connectionId,
          sourceHistoryId: td.historyEntryId
        });
        setTabScopedStatus("Favorito criado a partir do histórico.");
        break;
      }
    }
    closeTextDialog();
  };

  const runConfirmDialog = async () => {
    if (!confirmDialog) {
      return;
    }
    if (confirmDialog.kind === "deleteFavorite") {
      await api.deleteFavoriteQuery(confirmDialog.id);
      setFavoritesRefreshKey((k) => k + 1);
    } else {
      await api.deleteSnippet(confirmDialog.id);
      setSnippetsRefreshKey((k) => k + 1);
    }
    closeConfirmDialog();
  };

  const submitNewSnippet = async (payload: { title: string; body: string; tags: string[] }) => {
    const res = await api.createSnippet({
      title: payload.title,
      body: payload.body,
      tags: payload.tags
    });
    if (res.success) {
      setSnippetCreateOpen(false);
      setSnippetsRefreshKey((k) => k + 1);
      setTabScopedStatus("Snippet criado.");
    }
  };

  useEffect(() => {
    void (async () => {
      const settingsRes = await api.getSettings();
      if (settingsRes.success) {
        setSettings(settingsRes.data);
        setSidebarWidth(settingsRes.data.sidebarWidth);
        setResultsHeight(settingsRes.data.resultsHeight);
      }
      const wpRes = await api.getWorkspacePrefs();
      const connectionsRes = await api.listConnections();
      if (connectionsRes.success) {
        setConnections(connectionsRes.data);
      }

      let tabsList: WorkspaceTabDto[] = [];
      const tabsRes = await api.listWorkspaceTabs();
      if (tabsRes.success) {
        tabsList = tabsRes.data;
      }
      if (tabsList.length === 0) {
        const created = await api.createWorkspaceTab({ title: "Query 1", sqlText: "SELECT now();" });
        if (created.success) {
          tabsList = [created.data];
        }
      }

      const connId = initializeTabsFromBootstrap(tabsList, wpRes);

      await loadMetadataTree(connId);
      bootstrapDoneRef.current = true;
    })();
  }, []);

  useEffect(() => {
    if (!bootstrapDoneRef.current) {
      return;
    }
    void loadMetadataTree();
  }, [selectedConnectionId]);

  const fetchPaged = async (
    page: number,
    opts?: { pageSize?: number; sort?: Array<{ column: string; direction: "asc" | "desc" }> }
  ) => {
    setIsRunning(true);
    try {
      const local = validateSqlLocally(query);
      if (local.valid === false) {
        setTabScopedStatus(`Erro de sintaxe local: ${local.message}`);
        return;
      }
      const ps = opts?.pageSize ?? resultPageSize;
      const sort =
        opts?.sort ??
        (resultIncludesSortColumn(result?.columns, sortColumn)
          ? [{ column: sortColumn, direction: sortDirection }]
          : []);
      const { executionSql } = prepareSelectableExecutionSql(query, {
        metadataSchemas: metadataTree
      });
      const response = await api.executeSqlPaged({
        sql: executionSql,
        connectionId: selectedConnectionId,
        page,
        pageSize: ps,
        sort,
        countMode: "exact"
      });
      if (response.success) {
        gridInferSqlRef.current = cleanedSqlStatement(query);
        setResult(response.data);
        setResultPage(response.data.page ?? page);
        if (opts?.pageSize != null) {
          setResultPageSize(ps);
        }
        if (opts?.sort && opts.sort.length > 0) {
          setSortColumn(opts.sort[0]!.column);
          setSortDirection(opts.sort[0]!.direction);
        }
        const json = tabResultJson(response.data);
        if (activeTabId && json != null) {
          syncTabAfterExecute(query, json);
        }
        const totalMsg =
          response.data.total != null ? `total ${response.data.total}` : "total omitido";
        setTabScopedStatus(
          `Página ${response.data.page ?? page} (${totalMsg}, ${response.data.rowCount} linhas nesta página) em ${response.data.durationMs} ms.`
        );
      } else {
        const msg =
          response.error.code === "SQL_ERROR"
            ? appendPostgresStringLiteralHint(response.error.message)
            : response.error.message;
        setTabScopedStatus(`Erro SQL: ${msg}`);
        if (shouldOpenConnectionModalOnError(response.error.code)) {
          setShowConnectionModal(true);
        }
      }
    } finally {
      setIsRunning(false);
    }
  };

  const executeQuery = async () => {
    setIsRunning(true);
    try {
      const local = validateSqlLocally(query);
      if (local.valid === false) {
        setTabScopedStatus(`Erro de sintaxe local: ${local.message}`);
        return;
      }
      const cleaned = cleanedSqlStatement(query);

      if (isSelectableSql(cleaned)) {
        // Nova execução do editor: não reaproveitar ORDER BY de outra query (ex.: coluna "id" que não existe em SELECT name …).
        const sort: Array<{ column: string; direction: "asc" | "desc" }> = [];
        const { executionSql } = prepareSelectableExecutionSql(query, {
          metadataSchemas: metadataTree
        });
        const response = await api.executeSqlPaged({
          sql: executionSql,
          connectionId: selectedConnectionId,
          page: 1,
          pageSize: resultPageSize,
          sort,
          countMode: "exact"
        });
        if (response.success) {
          gridInferSqlRef.current = cleaned;
          setResult(response.data);
          setResultPage(1);
          if (response.data.columns?.length) {
            const vis = visibleResultColumns(response.data.columns);
            const first = vis[0] ?? response.data.columns[0]!;
            const sortStillValid = resultIncludesSortColumn(response.data.columns, sortColumn);
            if (!sortStillValid) {
              setSortColumn(first);
            }
          }
          const json = tabResultJson(response.data);
          if (activeTabId && json != null) {
            syncTabAfterExecute(query, json);
          }
          const totalMsg =
            response.data.total != null ? `total ${response.data.total}` : "total omitido";
          setTabScopedStatus(
            `Página 1 (${totalMsg}, ${response.data.rowCount} linhas nesta página) em ${response.data.durationMs} ms.`
          );
        } else {
          const msg =
            response.error.code === "SQL_ERROR"
              ? appendPostgresStringLiteralHint(response.error.message)
              : response.error.message;
          setTabScopedStatus(`Erro SQL: ${msg}`);
          if (shouldOpenConnectionModalOnError(response.error.code)) {
            setShowConnectionModal(true);
          }
        }
        return;
      }

      const response = await api.executeSql(query, selectedConnectionId);
      if (response.success) {
        gridInferSqlRef.current = null;
        setResult(response.data);
        const json = tabResultJson(response.data);
        if (activeTabId && json != null) {
          syncTabAfterExecute(query, json);
        }
        if (shouldRefreshMetadataTree(response.data.command)) {
          void loadMetadataTree();
        }
        setTabScopedStatus(
          `Comando ${response.data.command} executado em ${response.data.durationMs} ms (${response.data.rowCount} linhas).`
        );
      } else {
        const msg =
          response.error.code === "SQL_ERROR"
            ? appendPostgresStringLiteralHint(response.error.message)
            : response.error.message;
        setTabScopedStatus(`Erro SQL: ${msg}`);
        if (shouldOpenConnectionModalOnError(response.error.code)) {
          setShowConnectionModal(true);
        }
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleExport = async (format: "csv" | "json") => {
    const cleaned = cleanedSqlStatement(query);
    if (!isSelectableSql(cleaned)) {
      setTabScopedStatus("Export só é suportado para SELECT ou WITH … SELECT.");
      return;
    }
    const res = await exportEditorBlob({
      sql: query,
      connectionId: selectedConnectionId,
      format
    });
    if (res.success === false) {
      setTabScopedStatus(`Export: ${res.error.message}`);
      return;
    }
    const url = URL.createObjectURL(res.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = res.filename;
    a.click();
    URL.revokeObjectURL(url);
    setTabScopedStatus(`Download ${format.toUpperCase()} concluído.`);
  };

  const handleSortApply = (column: string, direction: "asc" | "desc") => {
    setSortColumn(column);
    setSortDirection(direction);
    void fetchPaged(1, { sort: [{ column, direction }] });
  };

  const handlePageSizeChange = (size: number) => {
    setResultPageSize(size);
    void fetchPaged(1, { pageSize: size });
  };

  const validateQuery = async () => {
    setIsValidating(true);
    const local = validateSqlLocally(query);
    if (local.valid === false) {
      setTabScopedStatus(`Erro de sintaxe local: ${local.message}`);
      setIsValidating(false);
      return;
    }
    const response = await api.validateSql(query, selectedConnectionId);
    if (response.success) {
      setTabScopedStatus("SQL válido localmente e no PostgreSQL.");
    } else {
      const msg =
        response.error.code === "SQL_ERROR"
          ? appendPostgresStringLiteralHint(response.error.message)
          : response.error.message;
      setTabScopedStatus(`Inválido: ${msg}`);
      if (shouldOpenConnectionModalOnError(response.error.code)) {
        setShowConnectionModal(true);
      }
    }
    setIsValidating(false);
  };

  const createTableViaUi = async () => {
    const response = await api.createTable({
      schema: createTableSchemaName,
      table: createTableName,
      columns: createTableColumns,
      connectionId: selectedConnectionId
    });
    if (response.success) {
      setShowCreateTableModal(false);
      await loadMetadataTree();
      setTabScopedStatus(`Tabela ${createTableSchemaName}.${createTableName} criada.`);
    } else {
      const msg =
        response.error.code === "SQL_ERROR"
          ? appendPostgresStringLiteralHint(response.error.message)
          : response.error.message;
      setTabScopedStatus(`Erro ao criar tabela: ${msg}`);
      if (shouldOpenConnectionModalOnError(response.error.code)) {
        setShowConnectionModal(true);
      }
    }
  };

  const insertViaUi = async () => {
    if (!selectedTable) return;
    const response = await api.insertRow({
      schema: selectedTable.schema,
      table: selectedTable.table,
      values: JSON.parse(insertValuesJson),
      connectionId: selectedConnectionId
    });
    if (response.success) {
      setResult(response.data);
      setShowInsertModal(false);
    } else {
      const msg =
        response.error.code === "SQL_ERROR"
          ? appendPostgresStringLiteralHint(response.error.message)
          : response.error.message;
      setTabScopedStatus(`Erro no insert: ${msg}`);
      if (shouldOpenConnectionModalOnError(response.error.code)) {
        setShowConnectionModal(true);
      }
    }
  };

  const handleSelectConnectionInSidebar = (id?: string) => {
    setSelectedConnectionId(id);
    persistWorkspacePrefs(id, activeTabIdRef.current);
    syncActiveTabConnectionId(id);
  };

  const openManualConnectionModal = () => {
    setConnectionFormTargetId("");
    setManualConnectionForm({ ...DEFAULT_MANUAL_CONNECTION_FORM });
    setShowConnectionModal(true);
  };

  const onConnectionModalTargetChange = (value: string) => {
    setConnectionFormTargetId(value);
    if (!value) {
      setManualConnectionForm({ ...DEFAULT_MANUAL_CONNECTION_FORM });
      return;
    }
    const connection = connections.find((item) => item.id === value);
    if (!connection) {
      return;
    }
    setManualConnectionForm({
      name: connection.name,
      host: connection.host,
      port: connection.port,
      user: connection.user,
      password: "",
      database: connection.database
    });
  };

  const testManualConnectionFromModal = async () => {
    if (connectionFormTargetId) {
      const response = await api.testConnection({ connectionId: connectionFormTargetId });
      setTabScopedStatus(
        response.success ? "Teste de conexão OK." : `Teste falhou: ${response.error.message}`
      );
      return;
    }
    const response = await api.testConnection({
      host: manualConnectionForm.host,
      port: manualConnectionForm.port,
      user: manualConnectionForm.user,
      password: manualConnectionForm.password,
      database: manualConnectionForm.database
    });
    setTabScopedStatus(
      response.success ? "Teste de conexão OK." : `Teste falhou: ${response.error.message}`
    );
  };

  const saveManualConnection = async () => {
    if (connectionFormTargetId) {
      const patchBody: PatchStoredConnectionPayload = {
        name: manualConnectionForm.name,
        host: manualConnectionForm.host,
        port: manualConnectionForm.port,
        user: manualConnectionForm.user,
        database: manualConnectionForm.database
      };
      if (manualConnectionForm.password.trim().length > 0) {
        patchBody.password = manualConnectionForm.password;
      }
      const response = await api.patchConnection(connectionFormTargetId, patchBody);
      if (response.success) {
        setConnections((prev) => prev.map((c) => (c.id === response.data.id ? response.data : c)));
        setShowConnectionModal(false);
        setTabScopedStatus("Conexão atualizada.");
      } else setTabScopedStatus(`Erro conexão: ${response.error.message}`);
      return;
    }
    const response = await api.createConnection(manualConnectionForm);
    if (response.success) {
      setConnections((prev) => [response.data, ...prev]);
      setSelectedConnectionId(response.data.id);
      persistWorkspacePrefs(response.data.id, activeTabIdRef.current);
      syncActiveTabConnectionId(response.data.id);
      setShowConnectionModal(false);
      setTabScopedStatus("Conexão manual salva.");
    } else setTabScopedStatus(`Erro conexão: ${response.error.message}`);
  };

  const saveSettings = async () => {
    const response = await api.putSettings({ ...settings, sidebarWidth, resultsHeight });
    if (response.success) {
      setSettings(response.data);
      setShowSettings(false);
      setTabScopedStatus("Settings salvos.");
    }
  };

  const activeTabTitle = workspaceTabs.find((t) => t.id === activeTabId)?.title ?? "Query";

  const sqlForGridInference =
    result?.page != null && gridInferSqlRef.current != null
      ? gridInferSqlRef.current
      : query;

  const inferredEditTarget = useMemo(
    () => inferSingleTableFromSelectable(sqlForGridInference),
    [sqlForGridInference]
  );

  const gridEditTarget =
    inferredEditTarget ??
    (selectedTable != null
      ? { schema: selectedTable.schema, table: selectedTable.table }
      : null);

  const gridTableMeta =
    gridEditTarget != null
      ? findTableFull(metadataTree, gridEditTarget.schema, gridEditTarget.table)
      : undefined;

  const gridEditContext: GridEditContext | null =
    gridEditTarget && gridTableMeta
      ? {
          schema: gridEditTarget.schema,
          table: gridEditTarget.table,
          meta: gridTableMeta,
          connectionId: selectedConnectionId
        }
      : null;

  const editorSection = (
    <div className="flex h-full min-h-0 min-w-0 flex-col border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)]">
      <div className="flex min-h-0 shrink-0 items-end gap-0 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg)]">
        <div className="min-h-0 min-w-0 flex-1 overflow-x-auto">
          <WorkspaceTabBar
            tabs={workspaceTabs}
            activeTabId={activeTabId}
            onSelect={(id) => void switchWorkspaceTab(id)}
            onAdd={() => void addWorkspaceTab()}
            onClose={(id) => void closeWorkspaceTab(id)}
            onRename={(id) => void renameWorkspaceTab(id)}
          />
        </div>
        <WorkspaceGlobalActions
          onImportSql={() => setImportSqlOpen(true)}
          onHealth={() => setShowHealthDashboard(true)}
          onSettings={() => setShowSettings(true)}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <SqlEditorPanel
        ref={sqlEditorRef}
        query={query}
        onChangeQuery={setQuery}
        onExecute={() => void executeQuery()}
        onValidate={() => void validateQuery()}
        onHistory={() => setHistoryOpen(true)}
        onSnippets={() => setSnippetsOpen(true)}
        onFavorites={() => setFavoritesOpen(true)}
        onSaveFavorite={() =>
          setTextDialog({
            kind: "saveFavorite",
            defaultName: activeTabTitle
          })
        }
        isRunning={isRunning}
        isValidating={isValidating}
        fontSize={settings.editorFontSize}
        wordWrap={settings.editorWordWrap}
        themeMode={theme}
        tabTitle={`${activeTabTitle} (statement único)`}
        editorInstanceKey={activeTabId}
        sqlCompletionSchemas={metadataTree}
      />
      </div>
    </div>
  );

  const sidebarTree = (
    <SidebarTree
      metadataTree={metadataTree}
      expandedSchemas={expandedSchemas}
      expandedTables={expandedTables}
      selectedTable={selectedTable}
      selectedConnectionId={selectedConnectionId}
      defaultRowLimit={settings.defaultRowLimit}
      connections={connections}
      isLoading={isLoadingTree}
      onRefresh={() => void loadMetadataTree()}
      onToggleSchema={(schema) => setExpandedSchemas((prev) => ({ ...prev, [schema]: !prev[schema] }))}
      onToggleTable={(schema, table) => {
        const key = `${schema}.${table}`;
        setExpandedTables((prev) => ({ ...prev, [key]: !prev[key] }));
        setSelectedTable({ schema, table });
      }}
      onSelectFromTable={(schema, table) =>
        setQuery(`SELECT * FROM "${schema}"."${table}" LIMIT ${settings.defaultRowLimit};`)
      }
      onInsert={(schema, table) => {
        setSelectedTable({ schema, table });
        const tf = findTableFull(metadataTree, schema, table);
        setInsertValuesJson(JSON.stringify(tf ? buildInsertDefaults(tf.columns) : {}, null, 2));
        setShowInsertModal(true);
      }}
      onOpenCreateTable={() => setShowCreateTableModal(true)}
      onInsertSql={(sql) => sqlEditorRef.current?.insertSnippet(sql)}
      onSelectConnection={handleSelectConnectionInSidebar}
      onOpenConnectionModal={() => openManualConnectionModal()}
    />
  );

  return (
    <AppShell header={null}>
      <WorkspaceChrome
        rootRef={rootRef}
        sidebarWidth={sidebarWidth}
        resultsHeight={resultsHeight}
        onLayoutCommit={handlePanelLayoutCommit}
        sidebar={sidebarTree}
        editor={editorSection}
        results={
          <ResultsGrid
            result={result}
            statusMessage={statusMessage}
            isPaged={result?.page != null}
            page={result?.page ?? resultPage}
            pageSize={result?.pageSize ?? resultPageSize}
            sortColumn={sortColumn || result?.columns?.[0] || ""}
            sortDirection={sortDirection}
            onPageChange={(p) => void fetchPaged(p)}
            onPageSizeChange={handlePageSizeChange}
            onSortApply={handleSortApply}
            onExportCsv={() => void handleExport("csv")}
            onExportJson={() => void handleExport("json")}
            gridEditContext={gridEditContext}
            onGridStatusMessage={setTabScopedStatus}
            onRefreshGridResults={async () => {
              const cleaned = cleanedSqlStatement(query);
              if (isSelectableSql(cleaned) && result?.page != null) {
                await fetchPaged(resultPage);
                return;
              }
              await executeQuery();
            }}
          />
        }
      />

      <QueryHistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        connections={connections}
        onPickSql={(sql) => {
          setQuery(sql);
          setHistoryOpen(false);
        }}
        onFavoriteEntry={(entry) =>
          setTextDialog({
            kind: "favoriteFromHistory",
            sql: entry.sqlText,
            connectionId: entry.connectionId,
            historyEntryId: entry.id
          })
        }
      />
      <SnippetsDrawer
        open={snippetsOpen}
        onClose={() => setSnippetsOpen(false)}
        refreshKey={snippetsRefreshKey}
        onOpenCreateSnippet={() => {
          setSnippetModalKey((k) => k + 1);
          setSnippetCreateOpen(true);
        }}
        onDeleteSnippet={(id) => setConfirmDialog({ kind: "deleteSnippet", id })}
        onInsert={(body) => {
          sqlEditorRef.current?.insertSnippet(body);
          setSnippetsOpen(false);
        }}
      />
      <FavoritesDrawer
        open={favoritesOpen}
        onClose={() => setFavoritesOpen(false)}
        refreshKey={favoritesRefreshKey}
        onRenameFavorite={(id, currentName) =>
          setTextDialog({ kind: "renameFavorite", id, defaultName: currentName })
        }
        onDeleteFavorite={(id) => setConfirmDialog({ kind: "deleteFavorite", id })}
        connections={connections}
        onPickSql={(sql, connectionId) => {
          setQuery(sql);
          if (connectionId) {
            handleSelectConnectionInSidebar(connectionId);
          }
          setFavoritesOpen(false);
        }}
      />

      <SqlImportModal
        open={importSqlOpen}
        onClose={() => setImportSqlOpen(false)}
        onImport={(sqlText, fileName) => {
          setQuery(sqlText);
          setTabScopedStatus(`Arquivo carregado: ${fileName}`);
        }}
      />

      <WorkspaceModalsHost
        textDialog={textDialog}
        onCloseText={closeTextDialog}
        onSubmitText={submitWorkspaceTextDialog}
        confirmDialog={confirmDialog}
        onCloseConfirm={closeConfirmDialog}
        onConfirmAction={runConfirmDialog}
        snippetCreateOpen={snippetCreateOpen}
        snippetModalKey={snippetModalKey}
        onCloseSnippetCreate={() => setSnippetCreateOpen(false)}
        onSubmitSnippet={submitNewSnippet}
      />

      <CreateTableModal
        open={showCreateTableModal}
        onClose={() => setShowCreateTableModal(false)}
        schemaName={createTableSchemaName}
        setSchemaName={setCreateTableSchemaName}
        tableName={createTableName}
        setTableName={setCreateTableName}
        columns={createTableColumns}
        setColumns={setCreateTableColumns}
        onSubmit={() => void createTableViaUi()}
      />

      <InsertRowModal
        open={showInsertModal}
        onClose={() => setShowInsertModal(false)}
        schema={selectedTable?.schema ?? ""}
        table={selectedTable?.table ?? ""}
        insertValuesJson={insertValuesJson}
        setInsertValuesJson={setInsertValuesJson}
        onSubmit={() => void insertViaUi()}
        onOpenDataImport={() => {
          if (!selectedTable) {
            setTabScopedStatus("Selecione uma tabela na árvore para importar dados.");
            return;
          }
          setShowInsertModal(false);
          setShowDataImportModal(true);
        }}
        columns={
          selectedTable
            ? findTableFull(metadataTree, selectedTable.schema, selectedTable.table)?.columns
            : undefined
        }
      />

      {selectedTable ? (
        <DataImportModal
          open={showDataImportModal}
          onClose={() => setShowDataImportModal(false)}
          schema={selectedTable.schema}
          table={selectedTable.table}
          connectionId={selectedConnectionId}
          onImported={(n) => {
            setTabScopedStatus(`Import: ${n} linha(s) inseridas.`);
            void loadMetadataTree();
          }}
        />
      ) : null}

      <ConnectionModal
        open={showConnectionModal}
        onClose={() => setShowConnectionModal(false)}
        title={connectionFormTargetId ? "Editar conexão" : "Nova conexão manual"}
        connectionFormTargetId={connectionFormTargetId}
        onConnectionTargetChange={onConnectionModalTargetChange}
        connections={connections}
        manualConnectionForm={manualConnectionForm}
        setManualConnectionForm={setManualConnectionForm}
        onTestConnection={() => void testManualConnectionFromModal()}
        onSaveConnection={() => void saveManualConnection()}
      />

      {showHealthDashboard && <HealthDashboard onClose={() => setShowHealthDashboard(false)} />}
      {showSettings && <SettingsPage settings={settings} onChange={setSettings} onSave={() => void saveSettings()} onClose={() => setShowSettings(false)} />}
    </AppShell>
  );
}

function App() {
  return (
    <WorkspaceStoreProvider>
      <AppContent />
    </WorkspaceStoreProvider>
  );
}

export default App;

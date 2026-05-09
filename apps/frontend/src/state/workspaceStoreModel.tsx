import { useMemo, useState } from "react";
import type { AppSettings, MetadataSchemaFull, QueryResult, StoredConnection } from "../services/api";
import { DEFAULT_APP_SETTINGS, DEFAULT_MANUAL_CONNECTION_FORM } from "./workspaceDefaults";
import type { CreateTableColumn, WorkspaceStoreValue } from "./workspaceStoreTypes";

export function useWorkspaceStoreModel(): WorkspaceStoreValue {
  const [query, setQuery] = useState("SELECT now();");
  const [isRunning, setIsRunning] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isLoadingTree, setIsLoadingTree] = useState(false);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [metadataTree, setMetadataTree] = useState<MetadataSchemaFull[]>([]);
  const [expandedSchemas, setExpandedSchemas] = useState<Record<string, boolean>>({});
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});
  const [selectedTable, setSelectedTable] = useState<{ schema: string; table: string } | null>(null);
  const [showCreateTableModal, setShowCreateTableModal] = useState(false);
  const [showInsertModal, setShowInsertModal] = useState(false);
  const [showConnectionModal, setShowConnectionModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showHealthDashboard, setShowHealthDashboard] = useState(false);
  const [connections, setConnections] = useState<StoredConnection[]>([]);
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | undefined>(undefined);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [manualConnectionForm, setManualConnectionForm] = useState({
    ...DEFAULT_MANUAL_CONNECTION_FORM
  });
  const [createTableSchemaName, setCreateTableSchemaName] = useState("public");
  const [createTableName, setCreateTableName] = useState("");
  const [createTableColumns, setCreateTableColumns] = useState<CreateTableColumn[]>([
    { name: "id", type: "SERIAL", nullable: false, primaryKey: true }
  ]);
  const [insertValuesJson, setInsertValuesJson] = useState('{\n  "name": "Novo valor"\n}');

  return useMemo<WorkspaceStoreValue>(
    () => ({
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
    }),
    [
      connections,
      createTableColumns,
      createTableName,
      createTableSchemaName,
      expandedSchemas,
      expandedTables,
      insertValuesJson,
      isLoadingTree,
      isRunning,
      isValidating,
      manualConnectionForm,
      metadataTree,
      query,
      result,
      selectedConnectionId,
      selectedTable,
      settings,
      showConnectionModal,
      showCreateTableModal,
      showInsertModal,
      showHealthDashboard,
      showSettings
    ]
  );
}

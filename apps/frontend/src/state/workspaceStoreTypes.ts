import type { Dispatch, SetStateAction } from "react";
import type { AppSettings, MetadataSchemaFull, QueryResult, StoredConnection } from "../services/api";

export type CreateTableColumn = {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
};

export type WorkspaceStoreValue = {
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  isRunning: boolean;
  setIsRunning: Dispatch<SetStateAction<boolean>>;
  isValidating: boolean;
  setIsValidating: Dispatch<SetStateAction<boolean>>;
  isLoadingTree: boolean;
  setIsLoadingTree: Dispatch<SetStateAction<boolean>>;
  result: QueryResult | null;
  setResult: Dispatch<SetStateAction<QueryResult | null>>;
  metadataTree: MetadataSchemaFull[];
  setMetadataTree: Dispatch<SetStateAction<MetadataSchemaFull[]>>;
  expandedSchemas: Record<string, boolean>;
  setExpandedSchemas: Dispatch<SetStateAction<Record<string, boolean>>>;
  expandedTables: Record<string, boolean>;
  setExpandedTables: Dispatch<SetStateAction<Record<string, boolean>>>;
  selectedTable: { schema: string; table: string } | null;
  setSelectedTable: Dispatch<SetStateAction<{ schema: string; table: string } | null>>;
  showCreateTableModal: boolean;
  setShowCreateTableModal: Dispatch<SetStateAction<boolean>>;
  showInsertModal: boolean;
  setShowInsertModal: Dispatch<SetStateAction<boolean>>;
  showConnectionModal: boolean;
  setShowConnectionModal: Dispatch<SetStateAction<boolean>>;
  showSettings: boolean;
  setShowSettings: Dispatch<SetStateAction<boolean>>;
  showHealthDashboard: boolean;
  setShowHealthDashboard: Dispatch<SetStateAction<boolean>>;
  connections: StoredConnection[];
  setConnections: Dispatch<SetStateAction<StoredConnection[]>>;
  selectedConnectionId: string | undefined;
  setSelectedConnectionId: Dispatch<SetStateAction<string | undefined>>;
  settings: AppSettings;
  setSettings: Dispatch<SetStateAction<AppSettings>>;
  manualConnectionForm: {
    name: string;
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
  };
  setManualConnectionForm: Dispatch<
    SetStateAction<{
      name: string;
      host: string;
      port: number;
      user: string;
      password: string;
      database: string;
    }>
  >;
  createTableSchemaName: string;
  setCreateTableSchemaName: Dispatch<SetStateAction<string>>;
  createTableName: string;
  setCreateTableName: Dispatch<SetStateAction<string>>;
  createTableColumns: CreateTableColumn[];
  setCreateTableColumns: Dispatch<SetStateAction<CreateTableColumn[]>>;
  insertValuesJson: string;
  setInsertValuesJson: Dispatch<SetStateAction<string>>;
};

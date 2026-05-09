import type { MetadataSchemaFull, StoredConnection } from "../services/api";
import { ConnectionsSection } from "./sidebar/ConnectionsSection";
import { SchemaTree } from "./sidebar/SchemaTree";
import { SidebarHeader } from "./sidebar/SidebarHeader";
import { cn } from "../lib/cn";

export type SidebarTreeProps = {
  metadataTree: MetadataSchemaFull[];
  expandedSchemas: Record<string, boolean>;
  expandedTables: Record<string, boolean>;
  selectedConnectionId?: string;
  defaultRowLimit: number;
  /** Destaca a tabela atualmente focada na UI (opcional) */
  selectedTable?: { schema: string; table: string } | null;
  connections: StoredConnection[];
  isLoading: boolean;
  onRefresh: () => void;
  onToggleSchema: (schema: string) => void;
  onToggleTable: (schema: string, table: string) => void;
  onSelectFromTable: (schema: string, table: string) => void;
  onInsert: (schema: string, table: string) => void;
  onOpenCreateTable: () => void;
  onInsertSql: (sql: string) => void;
  onSelectConnection: (id?: string) => void;
  onOpenConnectionModal: () => void;
};

export function SidebarTree(props: SidebarTreeProps) {
  return (
    <aside
      className={cn(
        "flex h-full min-h-0 flex-col overflow-hidden border-r border-[var(--color-border-subtle)] bg-[var(--color-surface)]"
      )}
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6">
        <div className="flex flex-col gap-8">
          <SidebarHeader isLoading={props.isLoading} onRefresh={props.onRefresh} />
          <ConnectionsSection
            connections={props.connections}
            selectedConnectionId={props.selectedConnectionId}
            onSelectConnection={props.onSelectConnection}
            onOpenConnectionModal={props.onOpenConnectionModal}
          />
          <SchemaTree
            metadataTree={props.metadataTree}
            expandedSchemas={props.expandedSchemas}
            expandedTables={props.expandedTables}
            selectedTable={props.selectedTable ?? undefined}
            selectedConnectionId={props.selectedConnectionId}
            defaultRowLimit={props.defaultRowLimit}
            onToggleSchema={props.onToggleSchema}
            onToggleTable={props.onToggleTable}
            onSelectFromTable={props.onSelectFromTable}
            onInsert={props.onInsert}
            onOpenCreateTable={props.onOpenCreateTable}
            onInsertSql={props.onInsertSql}
          />
        </div>
      </div>
    </aside>
  );
}

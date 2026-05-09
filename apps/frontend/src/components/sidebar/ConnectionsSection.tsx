import type { StoredConnection } from "../../services/api";
import { SelectField } from "../ui/SelectField";
import { ToolbarButton } from "../ui/ToolbarButton";

type Props = {
  connections: StoredConnection[];
  selectedConnectionId?: string;
  onSelectConnection: (id?: string) => void;
  onOpenConnectionModal: () => void;
};

export function ConnectionsSection(props: Props) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[length:var(--text-label)] font-semibold uppercase tracking-[0.08em] text-[var(--color-muted-fg)]">
          Conexões
        </h2>
        <ToolbarButton title="Nova conexão manual" className="min-w-fit shrink-0 px-2.5 text-[length:var(--text-label)]" onClick={props.onOpenConnectionModal}>
          + Manual
        </ToolbarButton>
      </div>
      <SelectField
        aria-label="Conexão ativa"
        value={props.selectedConnectionId ?? ""}
        onChange={(event) => props.onSelectConnection(event.target.value || undefined)}
      >
        <option value="">Auto / padrão</option>
        {props.connections.map((connection) => (
          <option key={connection.id} value={connection.id}>
            {connection.name} ({connection.host}:{connection.port})
          </option>
        ))}
      </SelectField>
    </section>
  );
}

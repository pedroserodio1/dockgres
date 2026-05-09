import type { Dispatch, SetStateAction } from "react";
import { BaseModal } from "../../components/CrudModals";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { SelectField } from "../../components/ui/SelectField";
import type { StoredConnection } from "../../services/api";

export type ManualConnectionForm = {
  name: string;
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
};

type ConnectionModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  connectionFormTargetId: string;
  onConnectionTargetChange: (connectionId: string) => void;
  connections: StoredConnection[];
  manualConnectionForm: ManualConnectionForm;
  setManualConnectionForm: Dispatch<SetStateAction<ManualConnectionForm>>;
  onTestConnection: () => void | Promise<void>;
  onSaveConnection: () => void | Promise<void>;
};

export function ConnectionModal(props: ConnectionModalProps) {
  const {
    open,
    onClose,
    title,
    connectionFormTargetId,
    onConnectionTargetChange,
    connections,
    manualConnectionForm,
    setManualConnectionForm,
    onTestConnection,
    onSaveConnection
  } = props;

  return (
    <BaseModal title={title} open={open} onClose={onClose}>
      <div className="mb-4 text-sm">
        <label className="block space-y-1">
          <span className="text-[var(--color-muted-fg)]">Conexão existente</span>
          <SelectField
            value={connectionFormTargetId}
            onChange={(event) => onConnectionTargetChange(event.target.value)}
          >
            <option value="">(nova)</option>
            {connections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-4 text-sm">
        <label className="space-y-1">
          <span className="text-[var(--color-muted-fg)]">Nome da conexão</span>
          <Input
            placeholder="Ex.: Produção local"
            value={manualConnectionForm.name}
            onChange={(event) =>
              setManualConnectionForm((prev) => ({ ...prev, name: event.target.value }))
            }
          />
        </label>
        <label className="space-y-1">
          <span className="text-[var(--color-muted-fg)]">Host</span>
          <Input
            placeholder="Ex.: localhost ou IP"
            value={manualConnectionForm.host}
            onChange={(event) =>
              setManualConnectionForm((prev) => ({ ...prev, host: event.target.value }))
            }
          />
        </label>
        <label className="space-y-1">
          <span className="text-[var(--color-muted-fg)]">Porta</span>
          <Input
            type="number"
            placeholder="5432"
            value={manualConnectionForm.port}
            onChange={(event) =>
              setManualConnectionForm((prev) => ({ ...prev, port: Number(event.target.value) }))
            }
          />
        </label>
        <label className="space-y-1">
          <span className="text-[var(--color-muted-fg)]">Usuário</span>
          <Input
            placeholder="Usuário do PostgreSQL"
            value={manualConnectionForm.user}
            onChange={(event) =>
              setManualConnectionForm((prev) => ({ ...prev, user: event.target.value }))
            }
            autoComplete="username"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[var(--color-muted-fg)]">Senha</span>
          <Input
            type="password"
            placeholder={connectionFormTargetId ? "(deixe vazio para manter atual)" : "Senha"}
            value={manualConnectionForm.password}
            onChange={(event) =>
              setManualConnectionForm((prev) => ({ ...prev, password: event.target.value }))
            }
            autoComplete="current-password"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[var(--color-muted-fg)]">Banco de dados</span>
          <Input
            placeholder="Nome do database"
            value={manualConnectionForm.database}
            onChange={(event) =>
              setManualConnectionForm((prev) => ({ ...prev, database: event.target.value }))
            }
          />
        </label>
      </div>
      <div className="mt-4 flex gap-3">
        <Button variant="secondary" onClick={() => void onTestConnection()}>
          Testar conexão
        </Button>
        <Button variant="primary" onClick={() => void onSaveConnection()}>
          Salvar conexão
        </Button>
      </div>
    </BaseModal>
  );
}

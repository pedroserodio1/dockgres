import type { Dispatch, SetStateAction } from "react";
import { BaseModal } from "../../components/CrudModals";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";

export type CreateTableColumnDraft = {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
};

type CreateTableModalProps = {
  open: boolean;
  onClose: () => void;
  schemaName: string;
  setSchemaName: Dispatch<SetStateAction<string>>;
  tableName: string;
  setTableName: Dispatch<SetStateAction<string>>;
  columns: CreateTableColumnDraft[];
  setColumns: Dispatch<SetStateAction<CreateTableColumnDraft[]>>;
  onSubmit: () => void | Promise<void>;
};

export function CreateTableModal(props: CreateTableModalProps) {
  const {
    open,
    onClose,
    schemaName,
    setSchemaName,
    tableName,
    setTableName,
    columns,
    setColumns,
    onSubmit
  } = props;

  return (
    <BaseModal title="Criar tabela" open={open} onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Input placeholder="Schema" value={schemaName} onChange={(e) => setSchemaName(e.target.value)} />
          <Input placeholder="Nome da tabela" value={tableName} onChange={(e) => setTableName(e.target.value)} />
        </div>
        {columns.map((column, index) => (
          <div key={index} className="grid grid-cols-12 gap-2">
            <Input
              className="col-span-4"
              value={column.name}
              onChange={(event) =>
                setColumns((prev) =>
                  prev.map((item, i) => (i === index ? { ...item, name: event.target.value } : item))
                )
              }
            />
            <Input
              className="col-span-4"
              value={column.type}
              onChange={(event) =>
                setColumns((prev) =>
                  prev.map((item, i) => (i === index ? { ...item, type: event.target.value } : item))
                )
              }
            />
          </div>
        ))}
        <div className="flex justify-between">
          <Button
            onClick={() =>
              setColumns((prev) => [
                ...prev,
                {
                  name: `column_${prev.length + 1}`,
                  type: "TEXT",
                  nullable: true,
                  primaryKey: false
                }
              ])
            }
          >
            + Coluna
          </Button>
          <Button variant="primary" onClick={() => void onSubmit()}>
            Criar tabela
          </Button>
        </div>
      </div>
    </BaseModal>
  );
}

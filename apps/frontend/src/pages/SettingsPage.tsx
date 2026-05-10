import type { AppSettings } from "../services/api";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { SelectField } from "../components/ui/SelectField";
import { OverlayScrim } from "../components/ui/OverlayScrim";

type Props = {
  settings: AppSettings;
  onChange: (settings: AppSettings) => void;
  onSave: () => void;
  onClose: () => void;
};

export function SettingsPage(props: Props) {
  return (
    <OverlayScrim className="flex justify-center overflow-y-auto py-10 px-6">
      <div className="my-auto w-full max-w-3xl rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] p-6 shadow-[var(--shadow-float)] ring-1 ring-[var(--color-border-subtle)]">
        <div className="mb-6 flex items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-4">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--color-fg)]">Settings</h2>
          <Button variant="ghost" size="sm" onClick={props.onClose}>
            Fechar
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <label className="space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Tema</span>
            <SelectField
              value={props.settings.theme}
              onChange={(event) =>
                props.onChange({ ...props.settings, theme: event.target.value as "dark" | "light" })
              }
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </SelectField>
          </label>
          <label className="space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Layout workspace</span>
            <SelectField
              value={props.settings.layoutMode}
              onChange={(event) =>
                props.onChange({ ...props.settings, layoutMode: event.target.value as "legacy" | "v2" })
              }
            >
              <option value="v2">V2 (grid)</option>
              <option value="legacy">Legado</option>
            </SelectField>
          </label>
          <label className="space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Fonte editor</span>
            <Input
              type="number"
              value={props.settings.editorFontSize}
              onChange={(event) =>
                props.onChange({ ...props.settings, editorFontSize: Number(event.target.value) })
              }
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Word wrap</span>
            <SelectField
              value={props.settings.editorWordWrap}
              onChange={(event) =>
                props.onChange({ ...props.settings, editorWordWrap: event.target.value as "on" | "off" })
              }
            >
              <option value="on">Ligado</option>
              <option value="off">Desligado</option>
            </SelectField>
          </label>
          <label className="space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Timeout SQL (ms)</span>
            <Input
              type="number"
              value={props.settings.sqlTimeoutMs}
              onChange={(event) =>
                props.onChange({ ...props.settings, sqlTimeoutMs: Number(event.target.value) })
              }
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Default row limit</span>
            <Input
              type="number"
              value={props.settings.defaultRowLimit}
              onChange={(event) =>
                props.onChange({ ...props.settings, defaultRowLimit: Number(event.target.value) })
              }
            />
          </label>
          <label className="col-span-2 space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Atalho executar SQL</span>
            <Input
              value={props.settings.shortcuts.execute}
              onChange={(event) =>
                props.onChange({
                  ...props.settings,
                  shortcuts: { ...props.settings.shortcuts, execute: event.target.value }
                })
              }
            />
          </label>
          <label className="col-span-2 space-y-1.5">
            <span className="text-[length:var(--text-label)] font-medium text-[var(--color-muted-fg)]">Atalho validar SQL</span>
            <Input
              value={props.settings.shortcuts.validate}
              onChange={(event) =>
                props.onChange({
                  ...props.settings,
                  shortcuts: { ...props.settings.shortcuts, validate: event.target.value }
                })
              }
            />
          </label>
        </div>
        <div className="mt-8 border-t border-[var(--color-border-subtle)] pt-6">
          <Button variant="primary" size="md" onClick={props.onSave}>
            Salvar settings
          </Button>
        </div>
      </div>
    </OverlayScrim>
  );
}

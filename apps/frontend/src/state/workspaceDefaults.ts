import type { AppSettings } from "../services/api";

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: "dark",
  editorFontSize: 14,
  editorWordWrap: "on",
  sqlTimeoutMs: 15000,
  defaultRowLimit: 100,
  sidebarWidth: 280,
  resultsHeight: 240,
  layoutMode: "v2",
  shortcuts: { execute: "Ctrl+Enter", validate: "Ctrl+Shift+V" }
};

export const DEFAULT_MANUAL_CONNECTION_FORM = {
  name: "Local manual",
  host: "localhost",
  port: 5432,
  user: "postgres",
  password: "postgres",
  database: "dockgres"
};

import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { ThemeProvider } from './theme/themeProvider'

vi.mock('@monaco-editor/react', () => ({
  default: ({
    value,
    onChange
  }: {
    value?: string
    onChange?: (value: string) => void
  }) => (
    <textarea
      aria-label="sql-editor"
      value={value}
      onChange={(event) => onChange?.(event.target.value)}
    />
  )
}))

const mockTab = {
  id: "660e8400-e29b-41d4-a716-446655440099",
  title: "Query 1",
  sqlText: "SELECT now();",
  connectionId: null as string | null,
  cursorJson: null as string | null,
  lastResultJson: null as string | null,
  sortIndex: 0,
  updatedAt: new Date().toISOString()
};

describe('App', () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";

        if (url.includes("/api/settings/workspace")) {
          return Promise.resolve({
            json: async () => ({
              success: true,
              data: { activeConnectionId: null, activeTabId: null },
              error: null
            })
          });
        }
        if (url.includes("/api/settings/connections")) {
          return Promise.resolve({ json: async () => ({ success: true, data: [], error: null }) });
        }
        if (url.includes("/api/settings") && !url.includes("workspace") && !url.includes("connections")) {
          return Promise.resolve({
            json: async () => ({
              success: true,
              data: {
                theme: "dark",
                editorFontSize: 14,
                editorWordWrap: "on",
                sqlTimeoutMs: 15000,
                defaultRowLimit: 100,
                sidebarWidth: 280,
                resultsHeight: 240,
                layoutMode: "v2",
                shortcuts: { execute: "Ctrl+Enter", validate: "Ctrl+Shift+V" }
              },
              error: null
            })
          });
        }
        if (url.includes("/api/workspace/tabs")) {
          if (method === "POST") {
            return Promise.resolve({
              json: async () => ({ success: true, data: mockTab, error: null })
            });
          }
          if (method === "PATCH") {
            return Promise.resolve({
              json: async () => ({ success: true, data: mockTab, error: null })
            });
          }
          return Promise.resolve({
            json: async () => ({ success: true, data: [], error: null })
          });
        }
        if (url.includes("/api/editor/metadata/tree/full")) {
          return Promise.resolve({
            json: async () => ({ success: true, data: { version: 1, schemas: [] }, error: null })
          });
        }
        if (url.includes("/api/monitor/sessions")) {
          return Promise.resolve({
            json: async () => ({
              success: true,
              data: {
                byState: [],
                byWaitEventType: [],
                avgQueryTimeMs: null,
                statementsAvailable: false
              },
              error: null
            })
          });
        }
        if (url.includes("/api/monitor/long-queries") || url.includes("/api/monitor/locks")) {
          return Promise.resolve({ json: async () => ({ success: true, data: [], error: null }) });
        }

        return Promise.resolve({ json: async () => ({ success: true, data: [], error: null }) });
      })
    );
  })

  it('renderiza painel principal e permite digitar no editor', async () => {
    render(
      <ThemeProvider>
        <App />
      </ThemeProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('Dockgres Explorer')).toBeTruthy()
    })

    const editor = await screen.findByLabelText('sql-editor')
    fireEvent.change(editor, { target: { value: 'SELECT 42' } })
    expect((editor as HTMLTextAreaElement).value).toBe('SELECT 42')
  })
})

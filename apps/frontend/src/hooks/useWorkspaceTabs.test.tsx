import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { WorkspaceTabDto } from "../services/api";
import { useWorkspaceTabs } from "./useWorkspaceTabs";

const tabDto = (): WorkspaceTabDto => ({
  id: "660e8400-e29b-41d4-a716-446655440099",
  title: "Query 1",
  sqlText: "SELECT 42;",
  connectionId: null,
  cursorJson: null,
  lastResultJson: null,
  sortIndex: 0,
  updatedAt: new Date().toISOString()
});

describe("useWorkspaceTabs", () => {
  it("initializeTabsFromBootstrap define aba ativa e sincroniza query", () => {
    const setQuery = vi.fn();
    const setResult = vi.fn();
    const setSelectedConnectionId = vi.fn();
    const bootstrapDoneRef = { current: false };
    const t = tabDto();

    const { result } = renderHook(() =>
      useWorkspaceTabs({
        query: "",
        result: null,
        setQuery,
        setResult,
        selectedConnectionId: undefined,
        setSelectedConnectionId,
        setStatusMessage: vi.fn(),
        bootstrapDoneRef
      })
    );

    act(() => {
      result.current.initializeTabsFromBootstrap([t], {
        success: true,
        data: { activeTabId: t.id, activeConnectionId: null },
        error: null
      });
    });

    expect(result.current.workspaceTabs).toHaveLength(1);
    expect(result.current.activeTabId).toBe(t.id);
    expect(setQuery).toHaveBeenCalledWith("SELECT 42;");
  });
});

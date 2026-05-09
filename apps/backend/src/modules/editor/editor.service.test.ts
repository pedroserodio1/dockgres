import { describe, expect, it, vi } from "vitest";

import { EditorRepository } from "./editor.repository";
import { EditorService } from "./editor.service";
import { SettingsRepository } from "../settings/settings.repository";
import { WorkspaceRepository } from "../workspace/workspace.repository";

describe("EditorService", () => {
  it("deve bloquear multi-statement", async () => {
    const repository = {
      execute: vi.fn(),
      validate: vi.fn()
    } as unknown as EditorRepository;

    const settingsRepository = {
      getConnectionById: vi.fn()
    } as unknown as SettingsRepository;

    const workspaceRepository = {
      appendHistory: vi.fn()
    } as unknown as WorkspaceRepository;

    const service = new EditorService(repository, settingsRepository, workspaceRepository);

    await expect(service.execute("SELECT 1; SELECT 2;")).rejects.toThrow(
      "Apenas um statement por execução é permitido no MVP."
    );
  });

  it("deve remover ';' final e executar um statement", async () => {
    const repository = {
      execute: vi.fn().mockResolvedValue({
        columns: [],
        rows: [],
        rowCount: 0,
        command: "SELECT",
        durationMs: 1
      }),
      validate: vi.fn()
    } as unknown as EditorRepository;

    const settingsRepository = {
      getConnectionById: vi.fn()
    } as unknown as SettingsRepository;

    const workspaceRepository = {
      appendHistory: vi.fn()
    } as unknown as WorkspaceRepository;

    const service = new EditorService(repository, settingsRepository, workspaceRepository);
    await service.execute("SELECT 1;");

    expect(repository.execute).toHaveBeenCalledWith("SELECT 1", undefined);
    expect(workspaceRepository.appendHistory).toHaveBeenCalled();
  });

  it("getSqlTemplates delega ao repositório com limite default", async () => {
    const getSqlTemplates = vi.fn().mockResolvedValue({
      select: "SELECT 1",
      insert: null,
      update: null,
      delete: null
    });
    const repository = {
      execute: vi.fn(),
      validate: vi.fn(),
      getSqlTemplates
    } as unknown as EditorRepository;

    const settingsRepository = {
      getConnectionById: vi.fn()
    } as unknown as SettingsRepository;

    const workspaceRepository = {
      appendHistory: vi.fn()
    } as unknown as WorkspaceRepository;

    const service = new EditorService(repository, settingsRepository, workspaceRepository);

    const result = await service.getSqlTemplates({
      schema: "public",
      objectName: "t",
      kind: "table"
    });

    expect(getSqlTemplates).toHaveBeenCalledWith(
      "public",
      "t",
      "table",
      {
        host: undefined,
        port: undefined,
        user: undefined,
        password: undefined,
        database: undefined
      },
      1000
    );
    expect(result.select).toBe("SELECT 1");
  });

  it("executePaged rejeita INSERT", async () => {
    const repository = {
      execute: vi.fn(),
      validate: vi.fn(),
      executePaged: vi.fn()
    } as unknown as EditorRepository;

    const settingsRepository = {
      getConnectionById: vi.fn()
    } as unknown as SettingsRepository;

    const workspaceRepository = {
      appendHistory: vi.fn()
    } as unknown as WorkspaceRepository;

    const service = new EditorService(repository, settingsRepository, workspaceRepository);

    await expect(
      service.executePaged({
        sql: "INSERT INTO t VALUES (1)",
        page: 1,
        pageSize: 10,
        sort: [],
        countMode: "exact"
      })
    ).rejects.toThrow("Apenas SELECT");

    expect(repository.executePaged).not.toHaveBeenCalled();
  });

  it("executePaged delega ao repositório na primeira página e registra histórico", async () => {
    const executePaged = vi.fn().mockResolvedValue({
      columns: ["a"],
      rows: [{ a: 1 }],
      rowCount: 1,
      command: "SELECT",
      durationMs: 2,
      page: 1,
      pageSize: 10,
      total: 1
    });
    const repository = {
      execute: vi.fn(),
      validate: vi.fn(),
      executePaged
    } as unknown as EditorRepository;

    const settingsRepository = {
      getConnectionById: vi.fn()
    } as unknown as SettingsRepository;

    const workspaceRepository = {
      appendHistory: vi.fn()
    } as unknown as WorkspaceRepository;

    const service = new EditorService(repository, settingsRepository, workspaceRepository);

    const out = await service.executePaged({
      sql: "SELECT 1",
      page: 1,
      pageSize: 10,
      sort: [],
      countMode: "exact"
    });

    expect(out.total).toBe(1);
    expect(executePaged).toHaveBeenCalledWith(
      "SELECT 1",
      undefined,
      expect.objectContaining({ page: 1, pageSize: 10, countMode: "exact" })
    );
    expect(workspaceRepository.appendHistory).toHaveBeenCalled();
  });
});

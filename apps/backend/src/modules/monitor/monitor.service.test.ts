import { describe, expect, it, vi } from "vitest";

import { SettingsRepository } from "../settings/settings.repository";
import { MonitorRepository } from "./monitor.repository";
import { MonitorService } from "./monitor.service";

describe("MonitorService", () => {
  it("resolve connectionId e delega locks ao repositório", async () => {
    const listLocks = vi.fn().mockResolvedValue([]);
    const monitorRepository = {
      listLocks,
      listLongQueries: vi.fn(),
      getSessions: vi.fn()
    } as unknown as MonitorRepository;

    const settingsRepository = {
      getConnectionById: vi.fn().mockReturnValue({
        id: "550e8400-e29b-41d4-a716-446655440000",
        name: "local",
        host: "db.example",
        port: 5432,
        user: "u",
        password: "p",
        database: "mydb",
        createdAt: ""
      })
    } as unknown as SettingsRepository;

    const service = new MonitorService(monitorRepository, settingsRepository);

    await service.getLocks({
      connectionId: "550e8400-e29b-41d4-a716-446655440000",
      datname: "mydb"
    });

    expect(listLocks).toHaveBeenCalledWith(
      {
        host: "db.example",
        port: 5432,
        user: "u",
        password: "p",
        database: "mydb"
      },
      { datname: "mydb", usename: undefined, minDurationSeconds: undefined }
    );
  });

  it("lança se connectionId não existir", async () => {
    const monitorRepository = {
      listLocks: vi.fn(),
      listLongQueries: vi.fn(),
      getSessions: vi.fn()
    } as unknown as MonitorRepository;

    const settingsRepository = {
      getConnectionById: vi.fn().mockReturnValue(null)
    } as unknown as SettingsRepository;

    const service = new MonitorService(monitorRepository, settingsRepository);

    await expect(
      service.getLocks({
        connectionId: "550e8400-e29b-41d4-a716-446655440000"
      })
    ).rejects.toThrow("Conexão não encontrada.");
  });

  it("usa credenciais manuais quando não há connectionId", async () => {
    const listLocks = vi.fn().mockResolvedValue([]);
    const monitorRepository = {
      listLocks,
      listLongQueries: vi.fn(),
      getSessions: vi.fn()
    } as unknown as MonitorRepository;

    const settingsRepository = {
      getConnectionById: vi.fn()
    } as unknown as SettingsRepository;

    const service = new MonitorService(monitorRepository, settingsRepository);

    await service.getLocks({
      host: "localhost",
      port: 5433,
      user: "u",
      password: "p",
      database: "d"
    });

    expect(settingsRepository.getConnectionById).not.toHaveBeenCalled();
    expect(listLocks).toHaveBeenCalledWith(
      { host: "localhost", port: 5433, user: "u", password: "p", database: "d" },
      expect.any(Object)
    );
  });
});

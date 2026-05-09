import type { SqlConnectionInput } from "../editor/editor.types";
import { SettingsRepository } from "../settings/settings.repository";
import type { MonitorQueryInput } from "./monitor.schema";
import { MonitorRepository, type MonitorFilters } from "./monitor.repository";
import type { MonitorLongQueryRow, MonitorLockRow, MonitorSessionsResult } from "./monitor.types";

export class MonitorService {
  constructor(
    private readonly monitorRepository: MonitorRepository,
    private readonly settingsRepository: SettingsRepository
  ) {}

  async getLocks(query: MonitorQueryInput): Promise<MonitorLockRow[]> {
    const resolved = this.resolveConnection(query);
    const filters = this.filtersFromQuery(query);
    return this.monitorRepository.listLocks(resolved, filters);
  }

  async getLongQueries(query: MonitorQueryInput): Promise<MonitorLongQueryRow[]> {
    const resolved = this.resolveConnection(query);
    const filters = this.filtersFromQuery(query);
    return this.monitorRepository.listLongQueries(resolved, filters);
  }

  async getSessions(query: MonitorQueryInput): Promise<MonitorSessionsResult> {
    const resolved = this.resolveConnection(query);
    const filters = this.filtersFromQuery(query);
    return this.monitorRepository.getSessions(resolved, filters);
  }

  private filtersFromQuery(query: MonitorQueryInput): MonitorFilters {
    return {
      datname: query.datname,
      usename: query.usename,
      minDurationSeconds: query.minDurationSeconds
    };
  }

  private resolveConnection(query: MonitorQueryInput): SqlConnectionInput | undefined {
    if (query.connectionId) {
      const stored = this.settingsRepository.getConnectionById(query.connectionId);
      if (!stored) {
        throw new Error("Conexão não encontrada.");
      }

      return {
        host: stored.host,
        port: stored.port,
        user: stored.user,
        password: stored.password,
        database: stored.database
      };
    }

    const hasManual =
      query.host !== undefined ||
      query.port !== undefined ||
      query.user !== undefined ||
      query.password !== undefined ||
      query.database !== undefined;

    if (!hasManual) {
      return undefined;
    }

    return {
      host: query.host,
      port: query.port,
      user: query.user,
      password: query.password,
      database: query.database
    };
  }
}

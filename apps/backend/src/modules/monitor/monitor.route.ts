import { FastifyInstance } from "fastify";

import { EditorRepository } from "../editor/editor.repository";
import { SettingsRepository } from "../settings/settings.repository";
import { AppEnv } from "../../config/env";
import { MonitorController } from "./monitor.controller";
import { MonitorRepository } from "./monitor.repository";
import { MonitorService } from "./monitor.service";

export async function registerMonitorRoutes(
  app: FastifyInstance,
  env: AppEnv,
  settingsRepository: SettingsRepository,
  editorRepository: EditorRepository
): Promise<void> {
  const monitorRepository = new MonitorRepository(env, editorRepository);
  const monitorService = new MonitorService(monitorRepository, settingsRepository);
  const controller = new MonitorController(monitorService);

  app.get("/locks", controller.locks.bind(controller));
  app.get("/long-queries", controller.longQueries.bind(controller));
  app.get("/sessions", controller.sessions.bind(controller));
}

import { FastifyInstance } from "fastify";

import { EditorRepository } from "../editor/editor.repository";
import { SettingsController } from "./settings.controller";
import { SettingsRepository } from "./settings.repository";

export async function registerSettingsRoutes(
  app: FastifyInstance,
  settingsRepository: SettingsRepository,
  editorRepository: EditorRepository
): Promise<void> {
  const controller = new SettingsController(settingsRepository, editorRepository);

  app.get("/", controller.getSettings.bind(controller));
  app.put("/", controller.updateSettings.bind(controller));

  app.get("/workspace", controller.getWorkspacePrefs.bind(controller));
  app.put("/workspace", controller.saveWorkspacePrefs.bind(controller));

  app.get("/connections", controller.listConnections.bind(controller));
  app.post("/connections", controller.createConnection.bind(controller));
  app.post("/connections/test", controller.testConnection.bind(controller));
  app.get("/connections/:id", controller.getConnectionById.bind(controller));
  app.patch("/connections/:id", controller.patchConnection.bind(controller));
  app.delete("/connections/:id", controller.deleteConnection.bind(controller));
}

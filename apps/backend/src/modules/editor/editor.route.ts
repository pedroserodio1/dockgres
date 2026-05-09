import { FastifyInstance } from "fastify";

import { AppEnv } from "../../config/env";
import { EditorController } from "./editor.controller";
import { EditorRepository } from "./editor.repository";
import { EditorService } from "./editor.service";
import { SettingsRepository } from "../settings/settings.repository";
import { WorkspaceRepository } from "../workspace/workspace.repository";

export async function registerEditorRoutes(
  app: FastifyInstance,
  env: AppEnv,
  settingsRepository: SettingsRepository,
  editorRepository: EditorRepository,
  workspaceRepository: WorkspaceRepository
): Promise<void> {
  const service = new EditorService(editorRepository, settingsRepository, workspaceRepository);
  const controller = new EditorController(service);

  app.post("/query/execute", controller.execute.bind(controller));
  app.post("/query/execute-paged", controller.executePaged.bind(controller));
  app.post("/export", controller.export.bind(controller));
  app.post(
    "/table/import",
    { bodyLimit: env.IMPORT_BODY_LIMIT_BYTES },
    controller.importTable.bind(controller)
  );
  app.post("/query/validate", controller.validate.bind(controller));
  app.get("/metadata/tree", controller.metadataTree.bind(controller));
  app.get("/metadata/tree/full", controller.metadataTreeFull.bind(controller));
  app.get("/metadata/sql-templates", controller.sqlTemplates.bind(controller));
  app.post("/table/create", controller.createTable.bind(controller));
  app.post("/table/insert", controller.insertRow.bind(controller));
  app.post("/table/update", controller.updateRow.bind(controller));
}

import { FastifyInstance } from "fastify";

import { AppEnv } from "../config/env";
import { EditorRepository } from "./editor/editor.repository";
import { registerDockerRoutes } from "./docker/docker.route";
import { registerEditorRoutes } from "./editor/editor.route";
import { registerSettingsRoutes } from "./settings/settings.route";
import { SettingsRepository } from "./settings/settings.repository";
import { WorkspaceRepository } from "./workspace/workspace.repository";
import { registerWorkspaceRoutes } from "./workspace/workspace.route";
import { registerMonitorRoutes } from "./monitor/monitor.route";

export async function registerModules(
  app: FastifyInstance,
  env: AppEnv,
  settingsRepository: SettingsRepository
): Promise<void> {
  const editorRepository = new EditorRepository(env);
  const workspaceRepository = new WorkspaceRepository(env);

  await app.register(
    async (dockerScope) => {
      await registerDockerRoutes(dockerScope, env);
    },
    { prefix: "/api/docker" }
  );

  await app.register(
    async (editorScope) => {
      await registerEditorRoutes(editorScope, env, settingsRepository, editorRepository, workspaceRepository);
    },
    { prefix: "/api/editor" }
  );

  await app.register(
    async (settingsScope) => {
      await registerSettingsRoutes(settingsScope, settingsRepository, editorRepository);
    },
    { prefix: "/api/settings" }
  );

  await app.register(
    async (workspaceScope) => {
      await registerWorkspaceRoutes(workspaceScope, workspaceRepository);
    },
    { prefix: "/api/workspace" }
  );

  await app.register(
    async (monitorScope) => {
      await registerMonitorRoutes(monitorScope, env, settingsRepository, editorRepository);
    },
    { prefix: "/api/monitor" }
  );
}

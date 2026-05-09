import { FastifyInstance } from "fastify";

import { WorkspaceController } from "./workspace.controller";
import { WorkspaceRepository } from "./workspace.repository";

export async function registerWorkspaceRoutes(
  app: FastifyInstance,
  workspaceRepository: WorkspaceRepository
): Promise<void> {
  const controller = new WorkspaceController(workspaceRepository);

  app.get("/tabs", controller.listTabs.bind(controller));
  app.post("/tabs", controller.createTab.bind(controller));
  app.put("/tabs/order", controller.reorderTabs.bind(controller));
  app.get("/tabs/:id", controller.getTab.bind(controller));
  app.patch("/tabs/:id", controller.patchTab.bind(controller));
  app.delete("/tabs/:id", controller.deleteTab.bind(controller));

  app.get("/query-history", controller.listHistory.bind(controller));
  app.delete("/query-history/:id", controller.deleteHistory.bind(controller));

  app.get("/favorites", controller.listFavorites.bind(controller));
  app.post("/favorites", controller.createFavorite.bind(controller));
  app.patch("/favorites/:id", controller.patchFavorite.bind(controller));
  app.delete("/favorites/:id", controller.deleteFavorite.bind(controller));

  app.get("/snippets", controller.listSnippets.bind(controller));
  app.post("/snippets", controller.createSnippet.bind(controller));
  app.patch("/snippets/:id", controller.patchSnippet.bind(controller));
  app.delete("/snippets/:id", controller.deleteSnippet.bind(controller));
}

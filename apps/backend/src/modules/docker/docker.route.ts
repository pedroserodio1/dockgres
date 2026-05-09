import { FastifyInstance } from "fastify";

import { AppEnv } from "../../config/env";
import { DockerController } from "./docker.controller";
import { DockerRepository } from "./docker.repository";
import { DockerService } from "./docker.service";

export async function registerDockerRoutes(app: FastifyInstance, env: AppEnv): Promise<void> {
  const repository = new DockerRepository(env);
  const service = new DockerService(repository);
  const controller = new DockerController(service);

  app.get("/containers", controller.listContainers.bind(controller));
  app.get("/postgres", controller.listPostgresCandidates.bind(controller));
}

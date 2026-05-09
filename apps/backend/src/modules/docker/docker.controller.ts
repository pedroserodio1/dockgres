import { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { fail, ok } from "../../common/types/api";
import {
  dockerContainersQuerySchema,
  dockerPostgresQuerySchema
} from "./docker.schema";
import { DockerService } from "./docker.service";

export class DockerController {
  constructor(private readonly dockerService: DockerService) {}

  async listContainers(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const query = dockerContainersQuerySchema.parse(request.query);
      const data = await this.dockerService.getContainers(query.runningOnly, query.name);
      return reply.status(200).send(ok(data));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async listPostgresCandidates(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const query = dockerPostgresQuerySchema.parse(request.query);
      const data = await this.dockerService.getPostgresCandidates(query.runningOnly);
      return reply.status(200).send(ok(data));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  private sendError(error: unknown, reply: FastifyReply): void {
    if (error instanceof z.ZodError) {
      reply
        .status(400)
        .send(fail("VALIDATION_ERROR", "Parâmetros de consulta inválidos.", { issues: error.issues }));
      return;
    }

    reply.status(500).send(fail("INTERNAL_ERROR", "Falha ao consultar informações do Docker."));
  }
}

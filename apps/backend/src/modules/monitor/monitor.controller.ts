import { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { fail, ok } from "../../common/types/api";
import { isDatabaseError, isPgAuthenticationFailure, safePostgresAuthMessage } from "../editor/pg-error";
import { monitorQuerySchema } from "./monitor.schema";
import { MonitorService } from "./monitor.service";

export class MonitorController {
  constructor(private readonly monitorService: MonitorService) {}

  async locks(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const query = monitorQuerySchema.parse(request.query);
      const data = await this.monitorService.getLocks(query);
      reply.status(200).send(ok(data));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async longQueries(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const query = monitorQuerySchema.parse(request.query);
      const data = await this.monitorService.getLongQueries(query);
      reply.status(200).send(ok(data));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async sessions(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const query = monitorQuerySchema.parse(request.query);
      const data = await this.monitorService.getSessions(query);
      reply.status(200).send(ok(data));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  private sendError(error: unknown, reply: FastifyReply): void {
    if (error instanceof z.ZodError) {
      reply
        .status(400)
        .send(fail("VALIDATION_ERROR", "Query inválida.", { issues: error.issues }));
      return;
    }

    if (isPgAuthenticationFailure(error)) {
      reply
        .status(401)
        .send(
          fail("PG_AUTH_FAILED", safePostgresAuthMessage(error), {
            code: isDatabaseError(error) ? error.code : undefined
          })
        );
      return;
    }

    if (isDatabaseError(error)) {
      reply.status(400).send(
        fail("SQL_ERROR", error.message, {
          position: error.position,
          code: error.code
        })
      );
      return;
    }

    if (error instanceof Error) {
      reply.status(400).send(fail("REQUEST_ERROR", error.message));
      return;
    }

    reply.status(500).send(fail("INTERNAL_ERROR", "Falha no monitoramento."));
  }
}

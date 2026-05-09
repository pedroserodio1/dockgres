import { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { fail, ok } from "../../common/types/api";
import { ResolvedSqlConnectionInput } from "../editor/editor.types";
import { EditorRepository } from "../editor/editor.repository";
import { isDatabaseError, isPgAuthenticationFailure, safePostgresAuthMessage } from "../editor/pg-error";
import {
  createConnectionSchema,
  patchConnectionSchema,
  testConnectionSchema,
  updateSettingsSchema,
  workspacePrefsSchema
} from "./settings.schema";
import { SettingsRepository } from "./settings.repository";

export class SettingsController {
  constructor(
    private readonly settingsRepository: SettingsRepository,
    private readonly editorRepository: EditorRepository
  ) {}

  getSettings(_request: FastifyRequest, reply: FastifyReply): void {
    reply.status(200).send(ok(this.settingsRepository.getSettings()));
  }

  updateSettings(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const payload = updateSettingsSchema.parse(request.body);
      reply.status(200).send(ok(this.settingsRepository.saveSettings(payload)));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  getWorkspacePrefs(_request: FastifyRequest, reply: FastifyReply): void {
    reply.status(200).send(ok(this.settingsRepository.getWorkspacePrefs()));
  }

  saveWorkspacePrefs(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const payload = workspacePrefsSchema.parse(request.body);
      reply.status(200).send(ok(this.settingsRepository.saveWorkspacePrefs(payload)));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  listConnections(_request: FastifyRequest, reply: FastifyReply): void {
    reply.status(200).send(ok(this.settingsRepository.listConnectionsPublic()));
  }

  getConnectionById(request: FastifyRequest, reply: FastifyReply): void {
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    const connection = this.settingsRepository.getConnectionPublicById(params.id);
    if (!connection) {
      reply.status(404).send(fail("NOT_FOUND", "Conexão não encontrada."));
      return;
    }
    reply.status(200).send(ok(connection));
  }

  createConnection(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const payload = createConnectionSchema.parse(request.body);
      const created = this.settingsRepository.createConnection(payload);
      reply.status(201).send(ok(created));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  patchConnection(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const params = z.object({ id: z.string().uuid() }).parse(request.params);
      const payload = patchConnectionSchema.parse(request.body);
      const updated = this.settingsRepository.updateConnection(params.id, payload);
      if (!updated) {
        reply.status(404).send(fail("NOT_FOUND", "Conexão não encontrada."));
        return;
      }
      reply.status(200).send(ok(updated));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  deleteConnection(request: FastifyRequest, reply: FastifyReply): void {
    const params = z.object({ id: z.string().uuid() }).parse(request.params);
    this.settingsRepository.deleteConnection(params.id);
    reply.status(200).send(ok({ deleted: true }));
  }

  async testConnection(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const body = testConnectionSchema.parse(request.body);
      let conn: ResolvedSqlConnectionInput;
      if ("connectionId" in body) {
        const stored = this.settingsRepository.getConnectionById(body.connectionId);
        if (!stored) {
          reply.status(404).send(fail("NOT_FOUND", "Conexão não encontrada."));
          return;
        }
        conn = {
          host: stored.host,
          port: stored.port,
          user: stored.user,
          password: stored.password,
          database: stored.database
        };
      } else {
        conn = body;
      }
      await this.editorRepository.probeConnection(conn);
      reply.status(200).send(ok({ ok: true }));
    } catch (error) {
      this.sendPgTestError(error, reply);
    }
  }

  private sendPgTestError(error: unknown, reply: FastifyReply): void {
    if (error instanceof z.ZodError) {
      reply.status(400).send(fail("VALIDATION_ERROR", "Payload inválido.", { issues: error.issues }));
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
    if (error instanceof Error) {
      reply.status(400).send(fail("CONNECTION_TEST_FAILED", error.message));
      return;
    }
    reply.status(500).send(fail("INTERNAL_ERROR", "Falha ao testar conexão."));
  }

  private sendError(error: unknown, reply: FastifyReply): void {
    if (error instanceof z.ZodError) {
      reply.status(400).send(fail("VALIDATION_ERROR", "Payload inválido.", { issues: error.issues }));
      return;
    }

    reply.status(500).send(fail("INTERNAL_ERROR", "Falha ao persistir settings."));
  }
}

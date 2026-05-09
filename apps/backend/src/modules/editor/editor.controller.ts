import { Readable } from "node:stream";

import { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { fail, ok } from "../../common/types/api";
import { isDatabaseError, isPgAuthenticationFailure, safePostgresAuthMessage } from "./pg-error";
import {
  editorCreateTableSchema,
  editorExecutePagedSchema,
  editorExecuteSchema,
  editorExportSchema,
  editorImportSchema,
  editorInsertSchema,
  editorUpdateSchema,
  editorValidateSchema,
  metadataTreeFullQuerySchema,
  sqlTemplatesQuerySchema
} from "./editor.schema";
import { EditorService } from "./editor.service";

export class EditorController {
  constructor(private readonly editorService: EditorService) {}

  async execute(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const body = editorExecuteSchema.parse(request.body);
      const result = await this.editorService.execute(body.sql, body.connection, body.connectionId);
      reply.status(200).send(ok(result));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async executePaged(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const body = editorExecutePagedSchema.parse(request.body);
      const result = await this.editorService.executePaged(body);
      reply.status(200).send(ok(result));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async export(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const body = editorExportSchema.parse(request.body);
      const disposition =
        body.format === "csv"
          ? 'attachment; filename="dockgres-export.csv"'
          : 'attachment; filename="dockgres-export.json"';
      reply.header("Content-Disposition", disposition);
      if (body.format === "csv") {
        reply.header("Content-Type", "text/csv; charset=utf-8");
        const stream = Readable.from(this.editorService.exportCsvLines(body));
        return reply.send(stream);
      }
      reply.header("Content-Type", "application/json; charset=utf-8");
      const stream = Readable.from(this.editorService.exportJsonRows(body));
      return reply.send(stream);
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async importTable(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const body = editorImportSchema.parse(request.body);
      const result = await this.editorService.importTable(body);
      reply.status(200).send(ok(result));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async validate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const body = editorValidateSchema.parse(request.body);
      await this.editorService.validate(body.sql, body.connection, body.connectionId);
      reply.status(200).send(ok({ valid: true }));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async metadataTree(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const query = z
        .object({
          host: z.string().optional(),
          port: z.coerce.number().optional(),
          user: z.string().optional(),
          password: z.string().optional(),
          database: z.string().optional(),
          connectionId: z.string().uuid().optional()
        })
        .parse(request.query);

      const data = await this.editorService.getMetadataTree(query, query.connectionId);
      reply.status(200).send(ok(data));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async metadataTreeFull(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const q = metadataTreeFullQuerySchema.parse(request.query);
      const data = await this.editorService.getMetadataTreeFull(
        {
          host: q.host,
          port: q.port,
          user: q.user,
          password: q.password,
          database: q.database
        },
        q.connectionId,
        q.sections
      );
      reply.status(200).send(ok(data));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async sqlTemplates(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const q = sqlTemplatesQuerySchema.parse(request.query);
      const data = await this.editorService.getSqlTemplates(q);
      reply.status(200).send(ok(data));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async createTable(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const body = editorCreateTableSchema.parse(request.body);
      await this.editorService.createTable(body, undefined, body.connectionId);
      reply.status(201).send(ok({ created: true }));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async insertRow(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const body = editorInsertSchema.parse(request.body);
      const result = await this.editorService.insertRow(body, undefined, body.connectionId);
      reply.status(200).send(ok(result));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  async updateRow(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    try {
      const body = editorUpdateSchema.parse(request.body);
      const result = await this.editorService.updateRow(body, undefined, body.connectionId);
      reply.status(200).send(ok(result));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  private sendError(error: unknown, reply: FastifyReply): void {
    if (error instanceof z.ZodError) {
      reply
        .status(400)
        .send(fail("VALIDATION_ERROR", "Payload inválido.", { issues: error.issues }));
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

    reply.status(500).send(fail("INTERNAL_ERROR", "Falha inesperada no editor SQL."));
  }
}

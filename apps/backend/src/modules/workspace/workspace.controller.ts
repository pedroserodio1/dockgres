import { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

import { fail, ok } from "../../common/types/api";
import {
  createFavoriteSchema,
  createSnippetSchema,
  createTabSchema,
  listHistoryQuerySchema,
  patchFavoriteSchema,
  patchSnippetSchema,
  patchTabSchema,
  reorderTabsSchema
} from "./workspace.schema";
import { WorkspaceRepository } from "./workspace.repository";

const idParams = z.object({ id: z.string().uuid() });

export class WorkspaceController {
  constructor(private readonly workspaceRepository: WorkspaceRepository) {}

  listTabs(_request: FastifyRequest, reply: FastifyReply): void {
    reply.status(200).send(ok(this.workspaceRepository.listTabs()));
  }

  getTab(request: FastifyRequest, reply: FastifyReply): void {
    const params = idParams.parse(request.params);
    const tab = this.workspaceRepository.getTab(params.id);
    if (!tab) {
      reply.status(404).send(fail("NOT_FOUND", "Aba não encontrada."));
      return;
    }
    reply.status(200).send(ok(tab));
  }

  createTab(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const body = createTabSchema.parse(request.body);
      const tab = this.workspaceRepository.createTab(body);
      reply.status(201).send(ok(tab));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  patchTab(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const params = idParams.parse(request.params);
      const body = patchTabSchema.parse(request.body);
      const tab = this.workspaceRepository.updateTab(params.id, body);
      if (!tab) {
        reply.status(404).send(fail("NOT_FOUND", "Aba não encontrada."));
        return;
      }
      reply.status(200).send(ok(tab));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  deleteTab(request: FastifyRequest, reply: FastifyReply): void {
    const params = idParams.parse(request.params);
    const deleted = this.workspaceRepository.deleteTab(params.id);
    if (!deleted) {
      reply.status(404).send(fail("NOT_FOUND", "Aba não encontrada."));
      return;
    }
    reply.status(200).send(ok({ deleted: true }));
  }

  reorderTabs(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const body = reorderTabsSchema.parse(request.body);
      this.workspaceRepository.reorderTabs(body.orderedIds);
      reply.status(200).send(ok({ ok: true }));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  listHistory(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const query = listHistoryQuerySchema.parse(request.query);
      const connectionId =
        query.connectionId === "" || query.connectionId === undefined ? undefined : query.connectionId;
      const data = this.workspaceRepository.listHistory({
        q: query.q,
        connectionId,
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 20
      });
      reply.status(200).send(ok(data));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  deleteHistory(request: FastifyRequest, reply: FastifyReply): void {
    const params = idParams.parse(request.params);
    const deleted = this.workspaceRepository.deleteHistory(params.id);
    if (!deleted) {
      reply.status(404).send(fail("NOT_FOUND", "Entrada de histórico não encontrada."));
      return;
    }
    reply.status(200).send(ok({ deleted: true }));
  }

  listFavorites(_request: FastifyRequest, reply: FastifyReply): void {
    reply.status(200).send(ok(this.workspaceRepository.listFavorites()));
  }

  createFavorite(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const body = createFavoriteSchema.parse(request.body);
      const fav = this.workspaceRepository.createFavorite(body);
      reply.status(201).send(ok(fav));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  patchFavorite(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const params = idParams.parse(request.params);
      const body = patchFavoriteSchema.parse(request.body);
      const fav = this.workspaceRepository.updateFavorite(params.id, body);
      if (!fav) {
        reply.status(404).send(fail("NOT_FOUND", "Favorito não encontrado."));
        return;
      }
      reply.status(200).send(ok(fav));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  deleteFavorite(request: FastifyRequest, reply: FastifyReply): void {
    const params = idParams.parse(request.params);
    const deleted = this.workspaceRepository.deleteFavorite(params.id);
    if (!deleted) {
      reply.status(404).send(fail("NOT_FOUND", "Favorito não encontrado."));
      return;
    }
    reply.status(200).send(ok({ deleted: true }));
  }

  listSnippets(request: FastifyRequest, reply: FastifyReply): void {
    const query = z.object({ tag: z.string().max(64).optional() }).parse(request.query);
    reply.status(200).send(ok(this.workspaceRepository.listSnippets(query.tag)));
  }

  createSnippet(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const body = createSnippetSchema.parse(request.body);
      const snippet = this.workspaceRepository.createSnippet(body);
      reply.status(201).send(ok(snippet));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  patchSnippet(request: FastifyRequest, reply: FastifyReply): void {
    try {
      const params = idParams.parse(request.params);
      const body = patchSnippetSchema.parse(request.body);
      const snippet = this.workspaceRepository.updateSnippet(params.id, body);
      if (!snippet) {
        reply.status(404).send(fail("NOT_FOUND", "Snippet não encontrado."));
        return;
      }
      reply.status(200).send(ok(snippet));
    } catch (error) {
      this.sendError(error, reply);
    }
  }

  deleteSnippet(request: FastifyRequest, reply: FastifyReply): void {
    const params = idParams.parse(request.params);
    const deleted = this.workspaceRepository.deleteSnippet(params.id);
    if (!deleted) {
      reply.status(404).send(fail("NOT_FOUND", "Snippet não encontrado."));
      return;
    }
    reply.status(200).send(ok({ deleted: true }));
  }

  private sendError(error: unknown, reply: FastifyReply): void {
    if (error instanceof z.ZodError) {
      reply.status(400).send(fail("VALIDATION_ERROR", "Payload inválido.", { issues: error.issues }));
      return;
    }
    reply.status(500).send(fail("INTERNAL_ERROR", "Falha ao processar workspace."));
  }
}

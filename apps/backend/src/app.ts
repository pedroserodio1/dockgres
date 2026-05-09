import Fastify, { FastifyInstance } from "fastify";

import { fail, ok } from "./common/types/api";
import { AppEnv } from "./config/env";
import { registerModules } from "./modules";
import { SettingsRepository } from "./modules/settings/settings.repository";

export function buildApp(env: AppEnv): FastifyInstance {
  const settingsRepository = new SettingsRepository(env);

  const app = Fastify({
    logger: true,
    bodyLimit: env.BODY_LIMIT_BYTES
  });

  app.get("/health", async (_request, reply) => {
    return reply.status(200).send(ok({ status: "ok" }));
  });

  app.get("/ready", async (_request, reply) => {
    try {
      settingsRepository.ping();
      return reply.status(200).send(ok({ status: "ready", sqlite: "ok" }));
    } catch {
      return reply.status(503).send(fail("NOT_READY", "Persistência SQLite indisponível."));
    }
  });

  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);
    reply.status(500).send(fail("INTERNAL_ERROR", "Erro interno do servidor."));
  });

  app.register(async (moduleScope) => {
    await registerModules(moduleScope, env, settingsRepository);
  });

  return app;
}

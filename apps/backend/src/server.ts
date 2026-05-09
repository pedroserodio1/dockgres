import { buildApp } from "./app";
import { getEnv } from "./config/env";

async function startServer(): Promise<void> {
  const env = getEnv();
  const app = buildApp(env);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Encerrando servidor...");
    await app.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  try {
    await app.listen({
      host: env.HOST,
      port: env.PORT
    });
  } catch (error) {
    app.log.error(error, "Falha ao iniciar servidor.");
    process.exit(1);
  }
}

void startServer();

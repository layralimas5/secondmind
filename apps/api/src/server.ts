import Fastify, { type FastifyServerOptions } from "fastify";
import cors from "@fastify/cors";
import { env, httpsOptions } from "./env.js";
import { healthRoutes } from "./routes/health.js";
import { googleRoutes } from "./routes/google.js";
import { assistantRoutes } from "./routes/assistant.js";

export function buildServer() {
  const options: Record<string, unknown> = {
    logger: {
      transport: {
        target: "pino-pretty",
        options: { translateTime: "HH:MM:ss" },
      },
    },
  };
  // Adiciona HTTPS quando há certificado mkcert (senão sobe em HTTP).
  if (httpsOptions) options.https = httpsOptions;

  const app = Fastify(options as FastifyServerOptions);

  app.register(cors, {
    // Aceita o frontend em localhost e na LAN (qualquer IP local na porta 5173).
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // curl/health
      const allowed =
        origin === env.WEB_ORIGIN ||
        /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+):\d+$/.test(
          origin,
        );
      cb(null, allowed);
    },
    credentials: true,
  });

  app.register(healthRoutes);
  app.register(googleRoutes);
  app.register(assistantRoutes);

  app.setErrorHandler(
    (error: Error & { statusCode?: number }, req, reply) => {
      req.log.error(error);
      reply.code(error.statusCode ?? 500).send({
        error: {
          code: "internal_error",
          message: error.message || "Erro interno.",
        },
      });
    },
  );

  return app;
}

import type { FastifyInstance } from "fastify";
import { assistantEnabled } from "../env.js";
import { requireUser } from "../auth.js";
import { runAssistant, buildDailyReport, type ChatTurn } from "../assistant.js";

export async function assistantRoutes(app: FastifyInstance): Promise<void> {
  // Guarda: sem chave da Anthropic, o assistente responde 503.
  app.addHook("onRequest", async (_req, reply) => {
    if (!assistantEnabled) {
      reply.code(503).send({
        error: {
          code: "assistant_disabled",
          message:
            "Assistente não configurado. Preencha ANTHROPIC_API_KEY no .env.",
        },
      });
    }
  });

  // Relatório completo do dia — usado na notificação inicial do dashboard.
  app.get("/assistant/briefing", async (req, reply) => {
    const user = await requireUser(req, reply);
    if (!user) return;
    try {
      const report = await buildDailyReport(user.id);
      return { report };
    } catch (err) {
      req.log.error({ err }, "Falha ao gerar o relatório do dia");
      reply.code(502).send({
        error: {
          code: "assistant_error",
          message:
            err instanceof Error ? err.message : "Erro ao gerar o relatório.",
        },
      });
    }
  });

  app.post<{ Body: { messages?: ChatTurn[] } }>(
    "/assistant/chat",
    async (req, reply) => {
      const user = await requireUser(req, reply);
      if (!user) return;

      const history = Array.isArray(req.body?.messages)
        ? req.body.messages
            .filter(
              (m) =>
                (m.role === "user" || m.role === "assistant") &&
                typeof m.content === "string" &&
                m.content.trim().length > 0,
            )
            .slice(-20)
        : [];

      if (history.length === 0 || history[history.length - 1]?.role !== "user") {
        reply.code(400).send({
          error: {
            code: "invalid_input",
            message: "Envie ao menos uma mensagem do usuário.",
          },
        });
        return;
      }

      try {
        const result = await runAssistant(user.id, history);
        return result;
      } catch (err) {
        req.log.error({ err }, "Falha no assistente");
        reply.code(502).send({
          error: {
            code: "assistant_error",
            message:
              err instanceof Error ? err.message : "Erro ao falar com a IA.",
          },
        });
      }
    },
  );
}

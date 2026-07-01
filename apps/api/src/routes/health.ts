import type { FastifyInstance } from "fastify";
import { googleEnabled } from "../env.js";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health", async () => ({
    status: "ok" as const,
    service: "secondmind-api",
    time: new Date().toISOString(),
    features: { googleCalendar: googleEnabled },
  }));
}

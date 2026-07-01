import type { FastifyReply, FastifyRequest } from "fastify";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env.js";
import { supabaseAdmin } from "./supabase.js";

export interface AuthedUser {
  id: string;
  email: string | null;
}

/** Extrai e valida o JWT do Supabase do header Authorization: Bearer <token>. */
export async function requireUser(
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<AuthedUser | null> {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) {
    reply.code(401).send({
      error: { code: "unauthorized", message: "Token ausente." },
    });
    return null;
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    reply.code(401).send({
      error: { code: "unauthorized", message: "Token inválido ou expirado." },
    });
    return null;
  }

  return { id: data.user.id, email: data.user.email ?? null };
}

// ── State assinado para o fluxo OAuth (sem persistência) ───────
// Carrega o userId pelo redirect do Google, com HMAC para impedir forja.
const STATE_SECRET = env.SUPABASE_SERVICE_ROLE_KEY;

export function signState(userId: string): string {
  const mac = createHmac("sha256", STATE_SECRET).update(userId).digest("hex");
  return Buffer.from(`${userId}.${mac}`).toString("base64url");
}

export function verifyState(state: string): string | null {
  try {
    const decoded = Buffer.from(state, "base64url").toString("utf8");
    const sep = decoded.lastIndexOf(".");
    if (sep < 0) return null;
    const userId = decoded.slice(0, sep);
    const mac = decoded.slice(sep + 1);
    const expected = createHmac("sha256", STATE_SECRET)
      .update(userId)
      .digest("hex");
    const a = Buffer.from(mac);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    return userId;
  } catch {
    return null;
  }
}

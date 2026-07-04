import type { VenturePriority, VentureStage } from "@secondmind/shared";

/** Cor de destaque de cada estágio (texto). */
export const STAGE_ACCENT: Record<VentureStage, string> = {
  idea: "text-zinc-400",
  building: "text-accent",
  testing: "text-warning",
  live: "text-success",
  paused: "text-zinc-500",
};

/** Cor do ponto/etiqueta de prioridade. */
export const PRIORITY_DOT: Record<VenturePriority, string> = {
  low: "bg-zinc-500",
  medium: "bg-warning",
  high: "bg-danger",
};

export const PRIORITY_TEXT: Record<VenturePriority, string> = {
  low: "text-zinc-400",
  medium: "text-warning",
  high: "text-danger",
};

/** Traduz erros do Supabase para mensagens acionáveis (com dica da migration). */
export function describeVentureError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  if (/does not exist|could not find the table|schema cache/i.test(msg))
    return "Tabelas de projetos não encontradas. Rode a migration 0016_ventures.sql no Supabase (SQL Editor).";
  if (/row-level security|violates row-level security|permission denied/i.test(msg))
    return "Ação bloqueada pelo RLS. Rode o bloco de policies da migration 0016 no Supabase.";
  return msg || "Erro inesperado. Tente novamente.";
}

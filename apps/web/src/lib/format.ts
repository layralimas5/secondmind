import { format, isToday, isTomorrow } from "date-fns";
import { ptBR } from "date-fns/locale";

export function formatCurrency(cents: number, currency = "BRL"): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
  }).format(cents / 100);
}

/** Converte um texto em reais ("1.234,56" ou "1234.56") para centavos. */
export function parseReaisToCents(input: string): number {
  const normalized = input
    .trim()
    .replace(/\s|R\$/g, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.round(value * 100);
}

export function formatDateBR(iso: string): string {
  return format(new Date(`${iso}T00:00:00`), "dd/MM/yyyy", { locale: ptBR });
}

/** Data de hoje no fuso LOCAL como YYYY-MM-DD (evita o "pulo" de dia do UTC). */
export function todayISO(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function formatTime(iso: string): string {
  return format(new Date(iso), "HH:mm", { locale: ptBR });
}

export function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  if (isToday(d)) return "Hoje";
  if (isTomorrow(d)) return "Amanhã";
  return format(d, "EEE, dd MMM", { locale: ptBR });
}

export function formatFullDate(date: Date = new Date()): string {
  return format(date, "EEEE, dd 'de' MMMM", { locale: ptBR });
}

export function greeting(date: Date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

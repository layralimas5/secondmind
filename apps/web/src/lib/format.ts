import {
  differenceInCalendarDays,
  format,
  isToday,
  isTomorrow,
} from "date-fns";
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

export interface DeadlineInfo {
  /** "faltam 5 dias", "vence hoje", "atrasado 3 dias"… */
  label: string;
  overdue: boolean;
  /** Vence hoje, amanhã ou nos próximos dias (merece destaque). */
  soon: boolean;
  days: number; // negativo quando já passou
}

/**
 * Contagem regressiva legível a partir de uma data ("yyyy-MM-dd").
 * Usa dias de calendário — "vence hoje" mesmo faltando poucas horas.
 */
export function deadlineInfo(dateStr: string): DeadlineInfo {
  const target = new Date(`${dateStr}T00:00:00`);
  const days = differenceInCalendarDays(target, new Date());
  if (days < 0) {
    const n = Math.abs(days);
    return {
      label: `atrasado ${n} ${n === 1 ? "dia" : "dias"}`,
      overdue: true,
      soon: false,
      days,
    };
  }
  if (days === 0) return { label: "vence hoje", overdue: false, soon: true, days };
  if (days === 1)
    return { label: "vence amanhã", overdue: false, soon: true, days };
  return {
    label: `faltam ${days} dias`,
    overdue: false,
    soon: days <= 7,
    days,
  };
}

/** "1h30", "2h", "45min" a partir de uma quantidade de minutos. */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h > 0) return m > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
  return `${m}min`;
}

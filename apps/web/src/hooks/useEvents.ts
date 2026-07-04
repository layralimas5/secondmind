import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { endOfDay } from "date-fns";
import type {
  CalendarEvent,
  CreateCalendarEventInput,
  GoogleAuthStatus,
  UpdateCalendarEventInput,
} from "@secondmind/shared";
import { supabase } from "@/lib/supabase";
import { apiFetch } from "@/lib/api";

/** Eventos entre agora e os próximos N dias (a partir do cache local). */
export function useUpcomingEvents(days = 7) {
  return useQuery({
    queryKey: ["events", "upcoming", days],
    queryFn: async (): Promise<CalendarEvent[]> => {
      const now = new Date();
      const until = endOfDay(new Date(now.getTime() + days * 86400000));
      const { data, error } = await supabase
        .from("calendar_events")
        .select("*")
        .gte("starts_at", now.toISOString())
        .lte("starts_at", until.toISOString())
        .order("starts_at", { ascending: true });
      if (error) throw error;
      return data as CalendarEvent[];
    },
  });
}

/** Eventos entre duas datas (para a visão de calendário do mês). */
export function useEventsInRange(startISO: string, endISO: string) {
  return useQuery({
    queryKey: ["events", "range", startISO, endISO],
    queryFn: async (): Promise<CalendarEvent[]> => {
      const { data, error } = await supabase
        .from("calendar_events")
        .select("*")
        .gte("starts_at", startISO)
        .lte("starts_at", endISO)
        .order("starts_at", { ascending: true });
      if (error) throw error;
      return data as CalendarEvent[];
    },
  });
}

export function useGoogleStatus() {
  return useQuery({
    queryKey: ["google", "status"],
    queryFn: () => apiFetch<GoogleAuthStatus>("/auth/google/status"),
    retry: false,
  });
}

export function useSyncCalendar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ synced: number; last_synced_at: string }>("/calendar/sync", {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["events"] });
      qc.invalidateQueries({ queryKey: ["google", "status"] });
    },
  });
}

/** Pede a URL de consentimento e redireciona o navegador para o Google. */
export async function startGoogleConnect(): Promise<void> {
  const { url } = await apiFetch<{ url: string }>("/auth/google/start");
  window.location.href = url;
}

/** Resultado da criação de feriados nacionais no Google. */
export interface AddHolidaysResult {
  years: number[];
  created: number;
  skipped: number;
  goldenCancelled: number;
}

/** Cria os feriados nacionais no Google e cancela o suporte golden nesses dias. */
export function useAddHolidays() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<AddHolidaysResult>("/calendar/holidays", { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useCreateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCalendarEventInput) =>
      apiFetch<CalendarEvent>("/calendar/events", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useUpdateEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: UpdateCalendarEventInput;
    }) =>
      apiFetch<CalendarEvent>(`/calendar/events/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, scope }: { id: string; scope?: "single" | "all" }) =>
      apiFetch<void>(
        `/calendar/events/${id}${scope === "all" ? "?scope=all" : ""}`,
        { method: "DELETE" },
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["events"] }),
  });
}

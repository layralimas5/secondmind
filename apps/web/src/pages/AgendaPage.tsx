import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  RefreshCw,
  Plug,
  Plus,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  CalendarPlus,
  CalendarDays,
  Clock,
} from "lucide-react";
import type { CalendarEvent } from "@secondmind/shared";
import { PageHeader } from "@/components/ui";
import {
  useEventsInRange,
  useGoogleStatus,
  useSyncCalendar,
  useAddHolidays,
  startGoogleConnect,
} from "@/hooks/useEvents";
import { EventModal } from "@/components/EventModal";
import { AgendaTimeline } from "@/components/AgendaTimeline";
import { Modal } from "@/components/Modal";
import { formatTime, formatDayLabel } from "@/lib/format";
import { cn } from "@/lib/cn";

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function dayKey(iso: string): string {
  return format(new Date(iso), "yyyy-MM-dd");
}

/** Dias (YYYY-MM-DD) que um evento cobre, para pintar todos na grade. */
function eventDayKeys(ev: CalendarEvent): string[] {
  const startKey = dayKey(ev.starts_at);
  const end = new Date(ev.ends_at);
  let lastKey: string;
  if (ev.all_day) {
    // Fim exclusivo (convenção Google): último dia real = fim - 1 dia.
    const endKey = dayKey(ev.ends_at);
    lastKey =
      endKey > startKey
        ? format(new Date(end.getTime() - 86400000), "yyyy-MM-dd")
        : startKey;
  } else {
    lastKey = dayKey(ev.ends_at);
  }
  const keys: string[] = [];
  let cur = new Date(`${startKey}T12:00:00`);
  const last = new Date(`${lastKey}T12:00:00`);
  // Teto de segurança contra intervalos absurdos.
  for (let i = 0; cur <= last && i < 366; i++) {
    keys.push(format(cur, "yyyy-MM-dd"));
    cur = new Date(cur.getTime() + 86400000);
  }
  return keys.length ? keys : [startKey];
}

export function AgendaPage() {
  const [params, setParams] = useSearchParams();
  const status = useGoogleStatus();
  const sync = useSyncCalendar();
  const addHolidays = useAddHolidays();
  const [connecting, setConnecting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<"month" | "timeline">("timeline");
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [day, setDay] = useState(() => new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [newDate, setNewDate] = useState<string>();
  const [dayModal, setDayModal] = useState<string | null>(null);

  // Intervalo da grade (semanas completas cobrindo o mês).
  const gridStart = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
  const gridEnd = endOfWeek(endOfMonth(month), { weekStartsOn: 0 });
  const days = useMemo(
    () => eachDayOfInterval({ start: gridStart, end: gridEnd }),
    [gridStart, gridEnd],
  );

  // Recua o início para capturar eventos de vários dias que começam antes da
  // grade mas se estendem para dentro dela.
  const events = useEventsInRange(
    new Date(gridStart.getTime() - 45 * 86400000).toISOString(),
    new Date(gridEnd.getTime() + 86399000).toISOString(),
  );

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events.data ?? []) {
      for (const k of eventDayKeys(ev)) {
        const arr = map.get(k) ?? [];
        arr.push(ev);
        map.set(k, arr);
      }
    }
    return map;
  }, [events.data]);

  // Eventos do dia selecionado (linha do tempo). Recua para capturar eventos
  // de vários dias que começam antes mas cobrem o dia.
  const dayEventsQuery = useEventsInRange(
    new Date(startOfDay(day).getTime() - 40 * 86400000).toISOString(),
    endOfDay(day).toISOString(),
  );
  const dayEvents = useMemo(() => {
    const key = format(day, "yyyy-MM-dd");
    return (dayEventsQuery.data ?? []).filter((ev) =>
      eventDayKeys(ev).includes(key),
    );
  }, [dayEventsQuery.data, day]);

  useEffect(() => {
    if (params.get("google_connected")) {
      setNotice("Google Calendar conectado! Sincronizando...");
      sync.mutate();
      params.delete("google_connected");
      setParams(params, { replace: true });
    } else if (params.get("google_error")) {
      setNotice(`Falha ao conectar: ${params.get("google_error")}`);
      params.delete("google_error");
      setParams(params, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function connect() {
    setConnecting(true);
    try {
      await startGoogleConnect();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Erro ao iniciar conexão.");
      setConnecting(false);
    }
  }

  async function importHolidays() {
    setNotice(null);
    try {
      const r = await addHolidays.mutateAsync();
      const parts = [
        r.created > 0
          ? `${r.created} feriado(s) adicionado(s)`
          : "feriados já estavam na agenda",
      ];
      if (r.skipped > 0 && r.created > 0) parts.push(`${r.skipped} já existiam`);
      if (r.goldenCancelled > 0)
        parts.push(`suporte golden cancelado em ${r.goldenCancelled} dia(s)`);
      setNotice(parts.join(" · "));
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Erro ao adicionar feriados.");
    }
  }

  function openNew(dateStr: string) {
    setEditingEvent(null);
    setNewDate(dateStr);
    setModalOpen(true);
  }
  function openEdit(ev: CalendarEvent) {
    setEditingEvent(ev);
    setModalOpen(true);
  }

  const connected = status.data?.connected ?? false;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Agenda"
        subtitle="Seus compromissos, em visão de calendário."
        action={
          connected ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                className="btn-ghost"
                onClick={importHolidays}
                disabled={addHolidays.isPending}
                title="Adiciona os feriados nacionais e cancela o suporte golden que cair neles"
              >
                <CalendarPlus size={15} />
                {addHolidays.isPending ? "Adicionando..." : "Feriados"}
              </button>
              <button
                className="btn-ghost"
                onClick={() => sync.mutate()}
                disabled={sync.isPending}
              >
                <RefreshCw
                  size={15}
                  className={sync.isPending ? "animate-spin" : ""}
                />
                {sync.isPending ? "Sincronizando..." : "Sincronizar"}
              </button>
              <button
                className="btn-primary"
                onClick={() => openNew(format(new Date(), "yyyy-MM-dd"))}
              >
                <Plus size={16} /> Novo evento
              </button>
            </div>
          ) : (
            <button
              className="btn-primary"
              onClick={connect}
              disabled={connecting}
            >
              <Plug size={16} />
              {connecting ? "Abrindo..." : "Conectar Google"}
            </button>
          )
        }
      />

      {notice && (
        <div className="card flex items-center gap-2 border-accent/30 bg-accent/10 px-4 py-3 text-sm text-accent">
          <CheckCircle2 size={16} /> {notice}
        </div>
      )}

      {/* Barra de navegação (adapta ao modo) + alternador de visão */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold capitalize text-white">
          {view === "month"
            ? format(month, "MMMM 'de' yyyy", { locale: ptBR })
            : format(day, "EEEE, dd 'de' MMMM", { locale: ptBR }).replace(
                /^./,
                (c) => c.toUpperCase(),
              )}
        </h2>
        <div className="flex items-center gap-2">
          {/* Alternador Mês / Linha do tempo */}
          <div className="flex rounded-lg border border-white/10 p-0.5">
            <button
              onClick={() => setView("timeline")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                view === "timeline"
                  ? "bg-white/10 text-white"
                  : "text-zinc-400 hover:text-white",
              )}
            >
              <Clock size={15} /> Linha do tempo
            </button>
            <button
              onClick={() => setView("month")}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                view === "month"
                  ? "bg-white/10 text-white"
                  : "text-zinc-400 hover:text-white",
              )}
            >
              <CalendarDays size={15} /> Mês
            </button>
          </div>

          {/* Anterior / Hoje / Próximo */}
          <div className="flex items-center gap-1">
            <button
              onClick={() =>
                view === "month"
                  ? setMonth((m) => addMonths(m, -1))
                  : setDay((d) => addDays(d, -1))
              }
              aria-label={view === "month" ? "Mês anterior" : "Dia anterior"}
              className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-zinc-400 transition hover:bg-white/5 hover:text-white"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              onClick={() =>
                view === "month"
                  ? setMonth(startOfMonth(new Date()))
                  : setDay(new Date())
              }
              className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-zinc-300 transition hover:bg-white/5 hover:text-white"
            >
              Hoje
            </button>
            <button
              onClick={() =>
                view === "month"
                  ? setMonth((m) => addMonths(m, 1))
                  : setDay((d) => addDays(d, 1))
              }
              aria-label={view === "month" ? "Próximo mês" : "Próximo dia"}
              className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 text-zinc-400 transition hover:bg-white/5 hover:text-white"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Calendário (mês) */}
      {view === "month" && (
        <div className="overflow-x-auto">
        <div className="min-w-[42rem]">
          {/* Cabeçalho de dias da semana */}
          <div className="grid grid-cols-7 border-b border-white/5 pb-2 text-center text-xs font-medium uppercase tracking-wide text-zinc-500">
            {WEEKDAYS.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          {/* Grade */}
          <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl bg-white/5">
            {days.map((day) => {
              const key = format(day, "yyyy-MM-dd");
              const inMonth = isSameMonth(day, month);
              const today = isToday(day);
              const dayEvents = byDay.get(key) ?? [];
              return (
                <button
                  key={key}
                  onClick={() => openNew(key)}
                  className={cn(
                    "flex min-h-[6.5rem] flex-col gap-1 p-1.5 text-left transition-colors",
                    inMonth ? "bg-ink-950" : "bg-ink-950/40",
                    "hover:bg-white/[0.03]",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-6 w-6 place-items-center rounded-full text-xs",
                      today
                        ? "bg-accent font-semibold text-ink-950"
                        : inMonth
                          ? "text-zinc-300"
                          : "text-zinc-600",
                    )}
                  >
                    {format(day, "d")}
                  </span>

                  <div className="flex flex-col gap-0.5">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEdit(ev);
                        }}
                        title={ev.title}
                        className={cn(
                          "flex items-center gap-1 truncate rounded px-1.5 py-0.5 text-[11px] transition hover:brightness-125",
                          !ev.color && "bg-accent/15 text-accent",
                        )}
                        style={
                          ev.color
                            ? { backgroundColor: `${ev.color}26`, color: ev.color }
                            : undefined
                        }
                      >
                        {!ev.all_day && (
                          <span className="shrink-0 text-[10px] opacity-70">
                            {formatTime(ev.starts_at)}
                          </span>
                        )}
                        <span className="truncate">{ev.title}</span>
                      </span>
                    ))}
                    {dayEvents.length > 3 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDayModal(key);
                        }}
                        className="px-1 text-left text-[10px] font-medium text-zinc-400 hover:text-accent"
                      >
                        +{dayEvents.length - 3} mais
                      </button>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        </div>
      )}

      {/* Linha do tempo (dia) */}
      {view === "timeline" && (
        <div className="overflow-x-auto">
          <AgendaTimeline
            day={day}
            events={dayEvents}
            onEditEvent={openEdit}
            onNewOnDay={openNew}
          />
        </div>
      )}

      {connected && status.data?.last_synced_at && (
        <p className="flex items-center gap-1.5 text-xs text-zinc-500">
          <CheckCircle2 size={13} className="text-success" />
          {status.data?.email ?? "conta Google"} · última sync{" "}
          {formatDayLabel(status.data.last_synced_at)}{" "}
          {formatTime(status.data.last_synced_at)}
        </p>
      )}

      {/* Painel do dia: todos os eventos daquele dia */}
      <Modal
        open={dayModal !== null}
        onClose={() => setDayModal(null)}
        title={
          dayModal
            ? format(new Date(`${dayModal}T12:00:00`), "EEEE, dd 'de' MMMM", {
                locale: ptBR,
              }).replace(/^./, (c) => c.toUpperCase())
            : ""
        }
      >
        <div className="space-y-1">
          {(dayModal ? (byDay.get(dayModal) ?? []) : []).map((ev) => (
            <button
              key={ev.id}
              onClick={() => {
                setDayModal(null);
                openEdit(ev);
              }}
              className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-white/5"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: ev.color ?? "#c8a24a" }}
              />
              <span className="w-16 shrink-0 text-xs text-zinc-400">
                {ev.all_day ? "dia" : formatTime(ev.starts_at)}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">
                {ev.title}
              </span>
            </button>
          ))}
          <button
            onClick={() => {
              const d = dayModal;
              setDayModal(null);
              if (d) openNew(d);
            }}
            className="btn-ghost mt-2 w-full justify-center"
          >
            <Plus size={15} /> Novo evento neste dia
          </button>
        </div>
      </Modal>

      <EventModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editingEvent}
        defaultDate={newDate}
      />
    </div>
  );
}

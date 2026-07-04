import { useEffect, useState, type FormEvent } from "react";
import { format } from "date-fns";
import { Check, Trash2 } from "lucide-react";
import type { CalendarEvent } from "@secondmind/shared";
import { Modal } from "./Modal";
import {
  useCreateEvent,
  useUpdateEvent,
  useDeleteEvent,
} from "@/hooks/useEvents";
import { cn } from "@/lib/cn";

function isoFrom(date: string, time: string): string {
  return new Date(`${date}T${time}:00`).toISOString();
}

type Repeat = "none" | "daily" | "weekly" | "monthly";
const REPEAT_LABELS: { value: Repeat; label: string }[] = [
  { value: "none", label: "Não repetir" },
  { value: "daily", label: "Todo dia" },
  { value: "weekly", label: "Toda semana" },
  { value: "monthly", label: "Todo mês" },
];
const WEEKDAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const WEEKDAY_SHORT = ["D", "S", "T", "Q", "Q", "S", "S"];

/** Monta a regra RRULE (recorrência) para o Google Calendar. */
function buildRecurrence(
  repeat: Repeat,
  weekdays: Set<number>,
  dateStr: string,
  until: string,
): string[] | undefined {
  if (repeat === "none") return undefined;
  const freq =
    repeat === "daily" ? "DAILY" : repeat === "weekly" ? "WEEKLY" : "MONTHLY";
  let rule = `RRULE:FREQ=${freq}`;
  if (repeat === "weekly") {
    const days = weekdays.size
      ? [...weekdays]
      : [new Date(`${dateStr}T12:00:00`).getDay()];
    rule +=
      ";BYDAY=" +
      days
        .sort((a, b) => a - b)
        .map((d) => WEEKDAY_CODES[d])
        .join(",");
  }
  if (until) rule += ";UNTIL=" + until.replace(/-/g, "") + "T235959Z";
  return [rule];
}

// Paleta por prioridade/tipo — a cor pinta o evento na agenda.
export const EVENT_COLORS: { value: string; label: string }[] = [
  { value: "#ef4444", label: "Urgente" },
  { value: "#f59e0b", label: "Alta" },
  { value: "#eab308", label: "Atenção" },
  { value: "#22c55e", label: "Tranquilo" },
  { value: "#3b82f6", label: "Trabalho" },
  { value: "#a855f7", label: "Pessoal" },
  { value: "#ec4899", label: "Especial" },
  { value: "#c8a24a", label: "Padrão" },
];

export function EventModal({
  open,
  onClose,
  initial,
  defaultDate,
}: {
  open: boolean;
  onClose: () => void;
  initial?: CalendarEvent | null;
  defaultDate?: string;
}) {
  const create = useCreateEvent();
  const update = useUpdateEvent();
  const del = useDeleteEvent();
  const editing = Boolean(initial);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const [title, setTitle] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [date, setDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState<string | null>(null);
  const [repeat, setRepeat] = useState<Repeat>("none");
  const [weekdays, setWeekdays] = useState<Set<number>>(new Set());
  const [until, setUntil] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmingDelete(false);
    if (initial) {
      const start = new Date(initial.starts_at);
      const end = new Date(initial.ends_at);
      const startKey = format(start, "yyyy-MM-dd");
      const endKey = format(end, "yyyy-MM-dd");
      // Em all-day o fim é exclusivo (dia seguinte): mostra o último dia real.
      const lastDayKey = initial.all_day
        ? endKey > startKey
          ? format(new Date(end.getTime() - 86400000), "yyyy-MM-dd")
          : startKey
        : endKey;
      setTitle(initial.title);
      setAllDay(initial.all_day);
      setDate(startKey);
      setEndDate(lastDayKey);
      setStartTime(format(start, "HH:mm"));
      setEndTime(format(end, "HH:mm"));
      setLocation(initial.location ?? "");
      setDescription(initial.description ?? "");
      setColor(initial.color ?? null);
    } else {
      const d = defaultDate ?? format(new Date(), "yyyy-MM-dd");
      setTitle("");
      setAllDay(false);
      setDate(d);
      setEndDate(d);
      setStartTime("09:00");
      setEndTime("10:00");
      setLocation("");
      setDescription("");
      setColor(null);
      setRepeat("none");
      setWeekdays(new Set());
      setUntil("");
    }
  }, [open, initial]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const t = title.trim();
    if (!t) {
      setError("Informe o título do evento.");
      return;
    }
    if (!date) {
      setError("Informe a data.");
      return;
    }
    const end = endDate || date;
    const starts_at = allDay ? isoFrom(date, "00:00") : isoFrom(date, startTime);
    const ends_at = allDay ? isoFrom(end, "00:00") : isoFrom(end, endTime);
    if (new Date(ends_at) < new Date(starts_at)) {
      setError("O término deve ser depois do início.");
      return;
    }
    const payload = {
      title: t,
      description: description.trim() || null,
      location: location.trim() || null,
      starts_at,
      ends_at,
      all_day: allDay,
      color,
      // Recorrência só ao criar (editar recorrência é feito no Google).
      recurrence: initial
        ? undefined
        : buildRecurrence(repeat, weekdays, date, until),
    };
    try {
      if (initial) {
        await update.mutateAsync({ id: initial.id, patch: payload });
      } else {
        await create.mutateAsync(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  async function doDelete(scope: "single" | "all") {
    if (!initial) return;
    try {
      await del.mutateAsync({ id: initial.id, scope });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao excluir.");
      setConfirmingDelete(false);
    }
  }

  const pending = create.isPending || update.isPending;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Editar evento" : "Novo evento"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="ev-title">
            Título *
          </label>
          <input
            id="ev-title"
            className="input"
            placeholder="Ex.: Reunião com cliente"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <label className="flex w-fit items-center gap-2 text-sm text-zinc-300">
          <input
            type="checkbox"
            className="h-4 w-4 accent-accent"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
          />
          Dia inteiro
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="ev-date">
              Início *
            </label>
            <div className="flex gap-2">
              <input
                id="ev-date"
                type="date"
                className="input"
                value={date}
                onChange={(e) => {
                  const v = e.target.value;
                  setDate(v);
                  // Mantém o término coerente (nunca antes do início).
                  if (v && endDate < v) setEndDate(v);
                }}
                required
              />
              {!allDay && (
                <input
                  aria-label="Hora de início"
                  type="time"
                  className="input w-32"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              )}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="ev-end-date">
              Término *
            </label>
            <div className="flex gap-2">
              <input
                id="ev-end-date"
                type="date"
                className="input"
                value={endDate}
                min={date}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
              {!allDay && (
                <input
                  aria-label="Hora de término"
                  type="time"
                  className="input w-32"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              )}
            </div>
          </div>
        </div>

        {!editing && (
          <div className="space-y-2">
            <label className="label" htmlFor="ev-repeat">
              Repetir
            </label>
            <select
              id="ev-repeat"
              className="input"
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as Repeat)}
            >
              {REPEAT_LABELS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>

            {repeat === "weekly" && (
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_SHORT.map((d, i) => {
                  const on = weekdays.has(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() =>
                        setWeekdays((prev) => {
                          const n = new Set(prev);
                          if (n.has(i)) n.delete(i);
                          else n.add(i);
                          return n;
                        })
                      }
                      className={cn(
                        "h-8 w-8 rounded-full border text-xs transition-colors",
                        on
                          ? "border-accent/40 bg-accent/15 text-accent"
                          : "border-white/10 text-zinc-400 hover:bg-white/5",
                      )}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            )}

            {repeat !== "none" && (
              <div>
                <label className="label" htmlFor="ev-until">
                  Repetir até (opcional)
                </label>
                <input
                  id="ev-until"
                  type="date"
                  className="input"
                  value={until}
                  onChange={(e) => setUntil(e.target.value)}
                />
              </div>
            )}
          </div>
        )}

        <div>
          <label className="label" htmlFor="ev-location">
            Local
          </label>
          <input
            id="ev-location"
            className="input"
            placeholder="Endereço, link da chamada..."
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          />
        </div>

        <div>
          <span className="label">Cor (prioridade)</span>
          <div className="flex flex-wrap items-center gap-2">
            {EVENT_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                onClick={() => setColor((cur) => (cur === c.value ? null : c.value))}
                title={c.label}
                aria-label={c.label}
                className={cn(
                  "grid h-7 w-7 place-items-center rounded-full transition-transform hover:scale-110",
                  color === c.value && "ring-2 ring-white ring-offset-2 ring-offset-ink-950",
                )}
                style={{ backgroundColor: c.value }}
              >
                {color === c.value && (
                  <Check size={14} className="text-ink-950" strokeWidth={3} />
                )}
              </button>
            ))}
            {color && (
              <button
                type="button"
                onClick={() => setColor(null)}
                className="text-[11px] text-zinc-500 hover:text-zinc-300"
              >
                limpar
              </button>
            )}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="ev-desc">
            Descrição
          </label>
          <textarea
            id="ev-desc"
            className="input min-h-20 resize-y"
            placeholder="Detalhes, pauta, observações..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        {confirmingDelete ? (
          <div className="space-y-2 rounded-lg border border-danger/30 bg-danger/5 p-3">
            <p className="text-sm text-zinc-200">
              {initial?.recurring_event_id
                ? "Este evento se repete. O que você quer excluir?"
                : "Excluir este evento? Também remove do Google."}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmingDelete(false)}
              >
                Cancelar
              </button>
              {initial?.recurring_event_id ? (
                <>
                  <button
                    type="button"
                    className="rounded-lg border border-danger/40 px-3 py-2 text-sm text-danger transition hover:bg-danger/10"
                    disabled={del.isPending}
                    onClick={() => doDelete("single")}
                  >
                    Somente este
                  </button>
                  <button
                    type="button"
                    className="rounded-lg bg-danger px-3 py-2 text-sm font-medium text-white transition hover:brightness-110"
                    disabled={del.isPending}
                    onClick={() => doDelete("all")}
                  >
                    Toda a série
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="rounded-lg bg-danger px-3 py-2 text-sm font-medium text-white transition hover:brightness-110"
                  disabled={del.isPending}
                  onClick={() => doDelete("single")}
                >
                  {del.isPending ? "Excluindo..." : "Excluir"}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 pt-1">
            {editing ? (
              <button
                type="button"
                className="btn-ghost text-danger hover:bg-danger/10"
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 size={15} /> Excluir
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" className="btn-ghost" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary" disabled={pending}>
                {pending ? "Salvando..." : editing ? "Salvar" : "Criar evento"}
              </button>
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}

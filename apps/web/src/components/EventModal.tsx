import { useEffect, useState, type FormEvent } from "react";
import { format } from "date-fns";
import type { CalendarEvent } from "@secondmind/shared";
import { Modal } from "./Modal";
import { useCreateEvent, useUpdateEvent } from "@/hooks/useEvents";

function isoFrom(date: string, time: string): string {
  return new Date(`${date}T${time}:00`).toISOString();
}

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
  const editing = Boolean(initial);

  const [title, setTitle] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (initial) {
      const start = new Date(initial.starts_at);
      const end = new Date(initial.ends_at);
      setTitle(initial.title);
      setAllDay(initial.all_day);
      setDate(format(start, "yyyy-MM-dd"));
      setStartTime(format(start, "HH:mm"));
      setEndTime(format(end, "HH:mm"));
      setLocation(initial.location ?? "");
      setDescription(initial.description ?? "");
    } else {
      setTitle("");
      setAllDay(false);
      setDate(defaultDate ?? format(new Date(), "yyyy-MM-dd"));
      setStartTime("09:00");
      setEndTime("10:00");
      setLocation("");
      setDescription("");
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
    const starts_at = allDay ? isoFrom(date, "00:00") : isoFrom(date, startTime);
    const ends_at = allDay ? isoFrom(date, "00:00") : isoFrom(date, endTime);
    if (!allDay && new Date(ends_at) < new Date(starts_at)) {
      setError("O horário de término deve ser depois do início.");
      return;
    }
    const payload = {
      title: t,
      description: description.trim() || null,
      location: location.trim() || null,
      starts_at,
      ends_at,
      all_day: allDay,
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

        <div className="grid gap-4 sm:grid-cols-3">
          <div className={allDay ? "sm:col-span-3" : ""}>
            <label className="label" htmlFor="ev-date">
              Data *
            </label>
            <input
              id="ev-date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          {!allDay && (
            <>
              <div>
                <label className="label" htmlFor="ev-start">
                  Início
                </label>
                <input
                  id="ev-start"
                  type="time"
                  className="input"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="ev-end">
                  Término
                </label>
                <input
                  id="ev-end"
                  type="time"
                  className="input"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </>
          )}
        </div>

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

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Salvando..." : editing ? "Salvar" : "Criar evento"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

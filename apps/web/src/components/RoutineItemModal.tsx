import { useEffect, useState, type FormEvent } from "react";
import {
  ROUTINE_PERIOD_LABELS,
  ROUTINE_PERIODS,
  WEEKDAYS,
  type RoutineItem,
  type RoutineItemInput,
  type RoutinePeriod,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import {
  useCreateRoutineItem,
  useUpdateRoutineItem,
} from "@/hooks/useRoutine";
import { ROUTINE_ICON_KEYS, RoutineIcon } from "@/lib/routineIcons";
import { cn } from "@/lib/cn";

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

export function RoutineItemModal({
  open,
  onClose,
  item,
  nextSort,
}: {
  open: boolean;
  onClose: () => void;
  item: RoutineItem | null;
  /** Posição (sort) para um novo hábito — vai para o fim da lista. */
  nextSort: number;
}) {
  const create = useCreateRoutineItem();
  const update = useUpdateRoutineItem();
  const editing = item != null;

  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState<string | null>(null);
  const [period, setPeriod] = useState<RoutinePeriod>("anytime");
  const [days, setDays] = useState<number[]>(EVERY_DAY);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (item) {
      setTitle(item.title);
      setIcon(item.icon);
      setPeriod(item.period);
      setDays(item.days_of_week.length ? item.days_of_week : EVERY_DAY);
    } else {
      setTitle("");
      setIcon(null);
      setPeriod("anytime");
      setDays(EVERY_DAY);
    }
  }, [open, item]);

  function toggleDay(value: number) {
    setDays((prev) =>
      prev.includes(value)
        ? prev.filter((d) => d !== value)
        : [...prev, value].sort((a, b) => a - b),
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError("Dê um nome ao hábito.");
      return;
    }
    if (days.length === 0) {
      setError("Escolha pelo menos um dia da semana.");
      return;
    }
    const input: RoutineItemInput = {
      title: title.trim(),
      icon,
      period,
      days_of_week: days,
    };
    try {
      if (editing && item) {
        await update.mutateAsync({ id: item.id, patch: input });
      } else {
        await create.mutateAsync({ ...input, sort: nextSort });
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
      title={editing ? "Editar hábito" : "Novo hábito"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="r-title">
            Hábito *
          </label>
          <input
            id="r-title"
            className="input"
            placeholder="Ex.: Exercício, Beber água, Leitura…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            required
          />
        </div>

        <div>
          <span className="label">Ícone</span>
          <div className="flex flex-wrap gap-1.5">
            {ROUTINE_ICON_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setIcon(icon === key ? null : key)}
                aria-label={`Ícone ${key}`}
                aria-pressed={icon === key}
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-lg border transition-colors",
                  icon === key
                    ? "border-accent/50 bg-accent/15 text-accent"
                    : "border-white/10 text-zinc-400 hover:bg-white/5",
                )}
              >
                <RoutineIcon name={key} size={17} />
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="label">Período do dia</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ROUTINE_PERIODS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={cn(
                  "rounded-lg border px-2 py-2 text-center text-xs transition-colors",
                  period === p
                    ? "border-accent/40 bg-accent/10 text-white"
                    : "border-white/10 text-zinc-400 hover:bg-white/5",
                )}
              >
                {ROUTINE_PERIOD_LABELS[p]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label mb-0">Dias da semana</span>
            <div className="flex gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setDays(EVERY_DAY)}
                className="text-accent hover:text-accent-soft"
              >
                Todos
              </button>
              <button
                type="button"
                onClick={() => setDays([1, 2, 3, 4, 5])}
                className="text-zinc-400 hover:text-zinc-200"
              >
                Úteis
              </button>
            </div>
          </div>
          <div className="flex gap-1.5">
            {WEEKDAYS.map((d) => {
              const on = days.includes(d.value);
              return (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDay(d.value)}
                  aria-label={d.label}
                  aria-pressed={on}
                  title={d.label}
                  className={cn(
                    "h-9 flex-1 rounded-lg border text-xs font-medium transition-colors",
                    on
                      ? "border-accent/40 bg-accent/10 text-white"
                      : "border-white/10 text-zinc-500 hover:bg-white/5",
                  )}
                >
                  {d.short}
                </button>
              );
            })}
          </div>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Salvando..." : editing ? "Salvar" : "Adicionar hábito"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

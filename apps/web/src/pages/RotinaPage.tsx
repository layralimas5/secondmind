import { useMemo, useState, type FormEvent } from "react";
import { HeartPulse, Plus, Sparkles } from "lucide-react";
import type { RoutineItem } from "@secondmind/shared";
import { PageHeader, SectionCard, EmptyState, Spinner } from "@/components/ui";
import { RoutineChecklist } from "@/components/RoutineChecklist";
import {
  useRoutineItems,
  useRoutineToday,
  useToggleRoutine,
  useCreateRoutineItem,
  useDeleteRoutineItem,
  useSeedRoutine,
} from "@/hooks/useRoutine";
import { formatFullDate } from "@/lib/format";

export function RotinaPage() {
  const items = useRoutineItems();
  const today = useRoutineToday();
  const toggle = useToggleRoutine();
  const create = useCreateRoutineItem();
  const remove = useDeleteRoutineItem();
  const seed = useSeedRoutine();

  const [newItem, setNewItem] = useState("");

  const list = items.data ?? [];
  const done = today.data ?? new Set<string>();
  const doneCount = useMemo(
    () => list.filter((i) => done.has(i.id)).length,
    [list, done],
  );
  const pct = list.length ? Math.round((doneCount / list.length) * 100) : 0;

  async function addItem(e: FormEvent) {
    e.preventDefault();
    const title = newItem.trim();
    if (!title) return;
    setNewItem("");
    await create.mutateAsync(title);
  }

  function onToggle(item: RoutineItem, next: boolean) {
    toggle.mutate({ itemId: item.id, done: next });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rotina"
        subtitle="Sua vida pessoal: saúde, leitura, devocional e mais."
      />

      {items.isLoading ? (
        <Spinner label="Carregando rotina..." />
      ) : list.length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={<HeartPulse size={26} />}
            title="Monte sua rotina"
            hint="Comece pela rotina sugerida ou adicione seus próprios hábitos."
          />
          <div className="flex justify-center">
            <button
              className="btn-primary"
              onClick={() => seed.mutate()}
              disabled={seed.isPending}
            >
              <Sparkles size={16} />
              {seed.isPending ? "Criando..." : "Criar rotina inicial"}
            </button>
          </div>
        </SectionCard>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <SectionCard
              title="Hoje"
              action={
                <span className="text-xs text-zinc-500">
                  {doneCount}/{list.length} · {pct}%
                </span>
              }
            >
              {/* Progresso */}
              <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <RoutineChecklist
                items={list}
                done={done}
                onToggle={onToggle}
                onDelete={(id) => remove.mutate(id)}
                pending={toggle.isPending}
              />

              <form onSubmit={addItem} className="mt-4 flex gap-2">
                <input
                  className="input"
                  placeholder="Adicionar hábito (ex.: Exercício, Água...)"
                  value={newItem}
                  onChange={(e) => setNewItem(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn-primary shrink-0 !px-3"
                  disabled={create.isPending}
                  aria-label="Adicionar hábito"
                >
                  <Plus size={18} />
                </button>
              </form>
            </SectionCard>
          </div>

          <div>
            <SectionCard title="Resumo" className="h-full">
              <p className="text-sm capitalize text-zinc-400">
                {formatFullDate()}
              </p>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-3xl font-semibold text-accent">{pct}%</span>
                <span className="text-sm text-zinc-500">concluído hoje</span>
              </div>
              <p className="mt-3 text-sm text-zinc-400">
                {doneCount === list.length
                  ? "Rotina do dia completa. Excelente! ✨"
                  : `Faltam ${list.length - doneCount} ${
                      list.length - doneCount === 1 ? "hábito" : "hábitos"
                    } para fechar o dia.`}
              </p>
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  );
}

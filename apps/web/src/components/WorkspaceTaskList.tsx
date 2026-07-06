import { useMemo } from "react";
import { Link } from "react-router-dom";
import { isPast, isToday } from "date-fns";
import { Check, ListTodo } from "lucide-react";
import type { Task, TaskPriority } from "@secondmind/shared";
import { EmptyState } from "@/components/ui";
import { formatDayLabel } from "@/lib/format";
import { cn } from "@/lib/cn";

const PRIORITY_DOT: Record<TaskPriority, string> = {
  low: "bg-zinc-500",
  medium: "bg-accent",
  high: "bg-warning",
  urgent: "bg-danger",
};

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function compareTasks(a: Task, b: Task): number {
  const pr = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (pr !== 0) return pr;
  const da = a.due_date ? new Date(a.due_date).getTime() : Infinity;
  const db = b.due_date ? new Date(b.due_date).getTime() : Infinity;
  return da - db;
}

function TaskRow({ task }: { task: Task }) {
  const done = task.status === "done";
  const overdue =
    !done &&
    task.due_date != null &&
    !isToday(new Date(task.due_date)) &&
    isPast(new Date(task.due_date));

  return (
    <div className="flex items-center gap-3 py-2">
      <span
        className={cn(
          "grid h-5 w-5 shrink-0 place-items-center rounded-md border",
          done
            ? "border-success bg-success/20 text-success"
            : "border-white/15 text-transparent",
        )}
      >
        <Check size={13} strokeWidth={3} />
      </span>
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT[task.priority]}`}
        title={`Prioridade: ${task.priority}`}
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "truncate text-sm",
            done ? "text-zinc-500 line-through" : "text-zinc-200",
          )}
        >
          {task.title}
        </p>
        {task.due_date && (
          <p
            className={cn(
              "text-[11px]",
              overdue ? "font-medium text-danger" : "text-zinc-500",
            )}
          >
            {formatDayLabel(task.due_date)}
            {overdue && " · atrasado"}
          </p>
        )}
      </div>
      {task.status === "in_progress" && (
        <span className="shrink-0 rounded bg-accent/10 px-1.5 py-0.5 text-[11px] text-accent">
          Em andamento
        </span>
      )}
    </div>
  );
}

/**
 * Lista somente-leitura das tarefas vinculadas a um cliente/projeto no CRM.
 * A criação e edição vivem na aba Tarefas — aqui é só espelho.
 */
export function WorkspaceTaskList({
  tasks,
  emptyHint,
}: {
  tasks: Task[];
  emptyHint?: string;
}) {
  const { pending, done } = useMemo(() => {
    const p = tasks
      .filter((t) => t.status !== "done")
      .sort(compareTasks);
    const d = tasks
      .filter((t) => t.status === "done")
      .sort(
        (a, b) =>
          new Date(b.completed_at ?? b.updated_at).getTime() -
          new Date(a.completed_at ?? a.updated_at).getTime(),
      );
    return { pending: p, done: d };
  }, [tasks]);

  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={<ListTodo size={24} />}
        title="Nenhuma tarefa vinculada"
        hint={emptyHint ?? "Vincule esta ficha a uma tarefa na aba Tarefas."}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="divide-y divide-white/5">
        {pending.map((t) => (
          <TaskRow key={t.id} task={t} />
        ))}
        {done.length > 0 && pending.length > 0 && (
          <div className="pt-2 text-[11px] uppercase tracking-wide text-zinc-600">
            Concluídas
          </div>
        )}
        {done.map((t) => (
          <TaskRow key={t.id} task={t} />
        ))}
      </div>
      <Link
        to="/tarefas"
        className="inline-flex items-center gap-1 text-xs text-accent hover:text-accent-soft"
      >
        Gerenciar na aba Tarefas
      </Link>
    </div>
  );
}

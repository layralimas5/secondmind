import { isPast, isToday } from "date-fns";
import { Briefcase, Check, ListChecks, Clock, Loader, Trash2 } from "lucide-react";
import type { Task, TaskPriority } from "@secondmind/shared";
import { formatDayLabel, formatDuration } from "@/lib/format";
import { useAllSubtasks } from "@/hooks/useTasks";

const PRIORITY_DOT: Record<TaskPriority, string> = {
  low: "bg-zinc-500",
  medium: "bg-accent",
  high: "bg-warning",
  urgent: "bg-danger",
};

export function TaskItem({
  task,
  onToggle,
  onDelete,
  onEdit,
  clientName,
  projectName,
}: {
  task: Task;
  onToggle: (t: Task) => void;
  onDelete?: (id: string) => void;
  onEdit?: (t: Task) => void;
  clientName?: string | null;
  projectName?: string | null;
}) {
  const done = task.status === "done";
  const overdue =
    !done &&
    task.due_date != null &&
    !isToday(new Date(task.due_date)) &&
    isPast(new Date(task.due_date));

  const allSubtasks = useAllSubtasks();
  const items = (allSubtasks.data ?? []).filter((s) => s.task_id === task.id);
  const subtasksTotal = items.length;
  const subtasksDone = items.filter((s) => s.done).length;

  const inProgress = task.status === "in_progress";

  const clientLabel = clientName
    ? projectName
      ? `${clientName} · ${projectName}`
      : clientName
    : null;

  const hasMeta =
    inProgress ||
    Boolean(clientLabel) ||
    Boolean(task.category) ||
    task.estimated_minutes != null ||
    subtasksTotal > 0;

  return (
    <div className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-white/5">
      <button
        onClick={() => onToggle(task)}
        aria-label={done ? "Reabrir task" : "Concluir task"}
        className={[
          "grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors",
          done
            ? "border-success bg-success/20 text-success"
            : "border-white/20 text-transparent hover:border-accent",
        ].join(" ")}
      >
        <Check size={13} strokeWidth={3} />
      </button>

      <span
        className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT[task.priority]}`}
        title={`Prioridade: ${task.priority}`}
      />

      <button
        type="button"
        onClick={onEdit ? () => onEdit(task) : undefined}
        disabled={!onEdit}
        className={`min-w-0 flex-1 text-left ${onEdit ? "cursor-pointer" : "cursor-default"}`}
      >
        <p
          className={`truncate text-sm ${
            done ? "text-zinc-500 line-through" : "text-zinc-200"
          }`}
        >
          {task.title}
        </p>
        {task.description && (
          <p className="truncate text-xs text-zinc-500">{task.description}</p>
        )}
        {task.due_date && (
          <p
            className={`text-[11px] ${overdue ? "font-medium text-danger" : "text-zinc-500"}`}
          >
            {formatDayLabel(task.due_date)}
            {overdue && " · atrasado"}
          </p>
        )}
        {hasMeta && (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-500">
            {inProgress && (
              <span className="flex items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-accent">
                <Loader size={11} /> Em andamento
              </span>
            )}
            {clientLabel && (
              <span className="flex items-center gap-1 rounded bg-accent/10 px-1.5 py-0.5 text-accent">
                <Briefcase size={11} /> {clientLabel}
              </span>
            )}
            {task.category && (
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-zinc-400">
                {task.category}
              </span>
            )}
            {subtasksTotal > 0 && (
              <span className="flex items-center gap-1">
                <ListChecks size={11} />
                {subtasksDone}/{subtasksTotal}
              </span>
            )}
            {task.estimated_minutes != null && (
              <span className="flex items-center gap-1">
                <Clock size={11} />
                {formatDuration(task.estimated_minutes)}
              </span>
            )}
          </div>
        )}
      </button>

      {onDelete && (
        <button
          onClick={() => onDelete(task.id)}
          aria-label="Excluir task"
          className="shrink-0 rounded-lg p-1.5 text-zinc-600 opacity-0 transition-opacity hover:text-danger group-hover:opacity-100"
        >
          <Trash2 size={15} />
        </button>
      )}
    </div>
  );
}

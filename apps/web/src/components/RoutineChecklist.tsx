import { Check, Trash2 } from "lucide-react";
import type { RoutineItem } from "@secondmind/shared";
import { RoutineIcon } from "@/lib/routineIcons";
import { cn } from "@/lib/cn";

export function RoutineChecklist({
  items,
  done,
  onToggle,
  onDelete,
  pending,
}: {
  items: RoutineItem[];
  done: Set<string>;
  onToggle: (item: RoutineItem, nextDone: boolean) => void;
  onDelete?: (id: string) => void;
  pending?: boolean;
}) {
  return (
    <ul className="flex flex-col">
      {items.map((item) => {
        const isDone = done.has(item.id);
        return (
          <li
            key={item.id}
            className="group flex items-center gap-3 rounded-lg px-1.5 py-2 hover:bg-white/[0.02]"
          >
            <button
              onClick={() => onToggle(item, !isDone)}
              disabled={pending}
              aria-label={isDone ? "Desmarcar" : "Concluir"}
              className={cn(
                "grid h-5 w-5 shrink-0 place-items-center rounded-md border transition-colors",
                isDone
                  ? "border-accent bg-accent/20 text-accent"
                  : "border-white/15 text-transparent hover:border-accent",
              )}
            >
              <Check size={13} />
            </button>
            <RoutineIcon
              name={item.icon}
              size={14}
              className="shrink-0 text-zinc-500"
            />
            <span
              className={cn(
                "flex-1 text-sm transition-colors",
                isDone ? "text-zinc-500 line-through" : "text-zinc-200",
              )}
            >
              {item.title}
            </span>
            {onDelete && (
              <button
                onClick={() => onDelete(item.id)}
                aria-label={`Remover ${item.title}`}
                className="shrink-0 rounded-lg p-1.5 text-zinc-600 opacity-0 transition hover:bg-danger/10 hover:text-danger group-hover:opacity-100"
              >
                <Trash2 size={14} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

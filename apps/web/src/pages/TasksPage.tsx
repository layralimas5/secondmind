import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import type { Task } from "@secondmind/shared";
import { PageHeader, SectionCard, Spinner, EmptyState } from "@/components/ui";
import { TaskItem } from "@/components/TaskItem";
import { TaskModal } from "@/components/TaskModal";
import { useTasks, useToggleTask, useDeleteTask } from "@/hooks/useTasks";

export function TasksPage() {
  const { data: tasks = [], isLoading } = useTasks();
  const toggleTask = useToggleTask();
  const deleteTask = useDeleteTask();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  function openNew() {
    setEditing(null);
    setModalOpen(true);
  }
  function openEdit(t: Task) {
    setEditing(t);
    setModalOpen(true);
  }

  const { pending, done } = useMemo(
    () => ({
      pending: tasks.filter((t) => t.status !== "done"),
      done: tasks.filter((t) => t.status === "done"),
    }),
    [tasks],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tarefas"
        subtitle="Organize o que precisa ser feito, com descrição, prioridade e prazo."
        action={
          <button className="btn-primary" onClick={openNew}>
            <Plus size={16} /> Nova tarefa
          </button>
        }
      />

      {isLoading ? (
        <Spinner />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard title={`Pendentes · ${pending.length}`}>
            {pending.length === 0 ? (
              <EmptyState
                title="Nenhuma tarefa pendente"
                hint="Clique em 'Nova tarefa' para adicionar e descrever uma."
              />
            ) : (
              <div className="flex flex-col">
                {pending.map((t) => (
                  <TaskItem
                    key={t.id}
                    task={t}
                    onToggle={toggleTask.mutate}
                    onDelete={deleteTask.mutate}
                    onEdit={openEdit}
                  />
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title={`Concluídas · ${done.length}`}>
            {done.length === 0 ? (
              <EmptyState title="Nada concluído ainda" />
            ) : (
              <div className="flex flex-col opacity-80">
                {done.slice(0, 30).map((t) => (
                  <TaskItem
                    key={t.id}
                    task={t}
                    onToggle={toggleTask.mutate}
                    onDelete={deleteTask.mutate}
                    onEdit={openEdit}
                  />
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      )}

      <TaskModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        initial={editing}
      />
    </div>
  );
}

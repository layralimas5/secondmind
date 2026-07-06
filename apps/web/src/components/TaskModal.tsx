import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import type {
  SubtaskDraft,
  Task,
  TaskPriority,
  TaskStatus,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import {
  useCreateTask,
  useReplaceSubtasks,
  useSubtasks,
  useUpdateTask,
} from "@/hooks/useTasks";
import { useClients } from "@/hooks/useClients";
import { useAllProjects } from "@/hooks/useProjects";
import { cn } from "@/lib/cn";

const PRIORITIES: { value: TaskPriority; label: string; dot: string }[] = [
  { value: "low", label: "Baixa", dot: "bg-zinc-500" },
  { value: "medium", label: "Média", dot: "bg-accent" },
  { value: "high", label: "Alta", dot: "bg-warning" },
  { value: "urgent", label: "Urgente", dot: "bg-danger" },
];

const STATUSES: { value: TaskStatus; label: string }[] = [
  { value: "todo", label: "A fazer" },
  { value: "in_progress", label: "Em andamento" },
  { value: "done", label: "Concluída" },
];

// Sugestões de categoria (texto livre com presets úteis).
const TASK_CATEGORIES = [
  "Trabalho",
  "Pessoal",
  "Estudos",
  "Casa",
  "Saúde",
  "Financeiro",
  "Projeto",
] as const;

function toDateInput(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

function toIsoNoon(date: string): string | null {
  return date ? new Date(`${date}T12:00:00`).toISOString() : null;
}

export function TaskModal({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Task | null;
}) {
  const create = useCreateTask();
  const update = useUpdateTask();
  const replaceSubtasks = useReplaceSubtasks();
  const editing = Boolean(initial);
  const subtasksQuery = useSubtasks(open && initial ? initial.id : undefined);
  const clientsQuery = useClients();
  const projectsQuery = useAllProjects();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [category, setCategory] = useState("");
  const [clientId, setClientId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [start, setStart] = useState("");
  const [due, setDue] = useState("");
  const [estHours, setEstHours] = useState("");
  const [estMinutes, setEstMinutes] = useState("");
  const [checklist, setChecklist] = useState<SubtaskDraft[]>([]);
  const [newItem, setNewItem] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Evita que o checklist seja re-semeado (e apague edições) quando a query
  // de subtarefas atualizar enquanto o modal está aberto.
  const checklistSeeded = useRef(false);

  useEffect(() => {
    if (!open) {
      checklistSeeded.current = false;
      return;
    }
    setError(null);
    setNewItem("");
    if (initial) {
      setTitle(initial.title);
      setDescription(initial.description ?? "");
      setPriority(initial.priority);
      setStatus(initial.status);
      setCategory(initial.category ?? "");
      setClientId(initial.client_id ?? "");
      setProjectId(initial.project_id ?? "");
      setStart(toDateInput(initial.start_date));
      setDue(toDateInput(initial.due_date));
      const mins = initial.estimated_minutes;
      setEstHours(mins != null ? String(Math.floor(mins / 60)) : "");
      setEstMinutes(mins != null ? String(mins % 60) : "");
    } else {
      setTitle("");
      setDescription("");
      setPriority("medium");
      setStatus("todo");
      setCategory("");
      setClientId("");
      setProjectId("");
      setStart("");
      setDue("");
      setEstHours("");
      setEstMinutes("");
      setChecklist([]);
      checklistSeeded.current = true;
    }
  }, [open, initial]);

  // Semeia o checklist com as subtarefas salvas (só uma vez ao abrir edição).
  useEffect(() => {
    if (!open || !initial || checklistSeeded.current) return;
    if (subtasksQuery.data) {
      setChecklist(
        subtasksQuery.data.map((s) => ({ title: s.title, done: s.done })),
      );
      checklistSeeded.current = true;
    }
  }, [open, initial, subtasksQuery.data]);

  function addChecklistItem() {
    const t = newItem.trim();
    if (!t) return;
    setChecklist((prev) => [...prev, { title: t, done: false }]);
    setNewItem("");
  }

  function toggleChecklistItem(index: number) {
    setChecklist((prev) =>
      prev.map((it, i) => (i === index ? { ...it, done: !it.done } : it)),
    );
  }

  function removeChecklistItem(index: number) {
    setChecklist((prev) => prev.filter((_, i) => i !== index));
  }

  // Projetos do cliente escolhido (o select de projeto depende do cliente).
  const clientProjects = useMemo(
    () =>
      clientId
        ? (projectsQuery.data ?? []).filter((p) => p.client_id === clientId)
        : [],
    [projectsQuery.data, clientId],
  );

  function onChangeClient(next: string) {
    setClientId(next);
    // Trocar de cliente invalida o projeto selecionado (é de outro cliente).
    setProjectId("");
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const t = title.trim();
    if (!t) {
      setError("Informe o título da tarefa.");
      return;
    }
    const totalMinutes =
      (Number(estHours) || 0) * 60 + (Number(estMinutes) || 0);
    const payload = {
      title: t,
      description: description.trim() || null,
      priority,
      status,
      category: category.trim() || null,
      // project_id só faz sentido com um cliente; sem cliente, ambos ficam nulos.
      client_id: clientId || null,
      project_id: clientId ? projectId || null : null,
      start_date: toIsoNoon(start),
      due_date: toIsoNoon(due),
      estimated_minutes: totalMinutes > 0 ? totalMinutes : null,
    };
    try {
      let taskId: string;
      if (initial) {
        const saved = await update.mutateAsync({
          id: initial.id,
          patch: {
            ...payload,
            completed_at:
              status === "done" ? new Date().toISOString() : null,
          },
        });
        taskId = saved.id;
      } else {
        const saved = await create.mutateAsync(payload);
        taskId = saved.id;
      }
      await replaceSubtasks.mutateAsync({ taskId, items: checklist });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    }
  }

  const pending =
    create.isPending || update.isPending || replaceSubtasks.isPending;
  const doneCount = checklist.filter((it) => it.done).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Editar tarefa" : "Nova tarefa"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="tk-title">
            Título *
          </label>
          <input
            id="tk-title"
            className="input"
            placeholder="O que precisa ser feito?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label" htmlFor="tk-desc">
            Descrição
          </label>
          <textarea
            id="tk-desc"
            className="input min-h-24 resize-y"
            placeholder="Detalhe a tarefa: contexto, passos, links, critérios de pronto..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div>
          <span className="label">Prioridade</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PRIORITIES.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setPriority(p.value)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-sm transition-colors",
                  priority === p.value
                    ? "border-accent/40 bg-accent/10 text-white"
                    : "border-white/10 text-zinc-400 hover:bg-white/5",
                )}
              >
                <span className={`h-2 w-2 rounded-full ${p.dot}`} />
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="tk-category">
              Categoria
            </label>
            <input
              id="tk-category"
              className="input"
              list="tk-category-list"
              placeholder="Selecione ou digite"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
            <datalist id="tk-category-list">
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label" htmlFor="tk-status">
              Status
            </label>
            <select
              id="tk-status"
              className="input"
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
            >
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Vínculo com cliente/projeto (opcional — tarefa "de cliente" no CRM). */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="tk-client">
              Cliente
            </label>
            <select
              id="tk-client"
              className="input"
              value={clientId}
              onChange={(e) => onChangeClient(e.target.value)}
            >
              <option value="">Sem cliente (pessoal)</option>
              {(clientsQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="tk-project">
              Projeto
            </label>
            <select
              id="tk-project"
              className="input"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              disabled={!clientId}
            >
              <option value="">
                {clientId ? "Sem projeto específico" : "Escolha um cliente antes"}
              </option>
              {clientProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="tk-start">
              Data de início
            </label>
            <input
              id="tk-start"
              type="date"
              className="input"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="tk-due">
              Prazo
            </label>
            <input
              id="tk-due"
              type="date"
              className="input"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </div>
        </div>

        <div>
          <span className="label">Tempo estimado</span>
          <div className="flex items-center gap-2">
            <input
              className="input"
              type="number"
              min={0}
              inputMode="numeric"
              placeholder="0"
              aria-label="Horas estimadas"
              value={estHours}
              onChange={(e) => setEstHours(e.target.value)}
            />
            <span className="text-sm text-zinc-500">h</span>
            <input
              className="input"
              type="number"
              min={0}
              max={59}
              inputMode="numeric"
              placeholder="00"
              aria-label="Minutos estimados"
              value={estMinutes}
              onChange={(e) => setEstMinutes(e.target.value)}
            />
            <span className="text-sm text-zinc-500">min</span>
          </div>
        </div>

        {/* Checklist / subtarefas */}
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="label mb-0">Checklist</span>
            {checklist.length > 0 && (
              <span className="text-[11px] text-zinc-500">
                {doneCount}/{checklist.length} concluídos
              </span>
            )}
          </div>

          {checklist.length > 0 && (
            <ul className="mb-2 space-y-1">
              {checklist.map((it, i) => (
                <li key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleChecklistItem(i)}
                    aria-label={it.done ? "Desmarcar item" : "Marcar item"}
                    className={cn(
                      "grid h-5 w-5 shrink-0 place-items-center rounded-md border text-[10px] transition-colors",
                      it.done
                        ? "border-success bg-success/20 text-success"
                        : "border-white/20 text-transparent hover:border-accent",
                    )}
                  >
                    ✓
                  </button>
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate text-sm",
                      it.done ? "text-zinc-500 line-through" : "text-zinc-200",
                    )}
                  >
                    {it.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeChecklistItem(i)}
                    aria-label="Remover item"
                    className="shrink-0 rounded p-1 text-zinc-600 hover:text-danger"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="flex items-center gap-2">
            <input
              className="input"
              placeholder="Adicionar item ao checklist"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addChecklistItem();
                }
              }}
            />
            <button
              type="button"
              onClick={addChecklistItem}
              className="btn-ghost shrink-0 px-3"
              aria-label="Adicionar item"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Salvando..." : editing ? "Salvar" : "Adicionar tarefa"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import {
  VENTURE_KIND_LABELS,
  VENTURE_PRIORITY_LABELS,
  VENTURE_STAGE_LABELS,
  VENTURE_STAGES,
  type Venture,
  type VentureInput,
  type VentureKind,
  type VentureLink,
  type VenturePriority,
  type VentureStage,
} from "@secondmind/shared";
import { Modal } from "./Modal";
import { useCreateVenture, useUpdateVenture } from "@/hooks/useVentures";
import { todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

const KINDS = Object.keys(VENTURE_KIND_LABELS) as VentureKind[];
const PRIORITIES = Object.keys(VENTURE_PRIORITY_LABELS) as VenturePriority[];

export function VentureModal({
  open,
  onClose,
  venture,
}: {
  open: boolean;
  onClose: () => void;
  venture: Venture | null;
}) {
  const create = useCreateVenture();
  const update = useUpdateVenture();
  const editing = venture != null;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [stage, setStage] = useState<VentureStage>("idea");
  const [kind, setKind] = useState<VentureKind>("saas");
  const [priority, setPriority] = useState<VenturePriority>("medium");
  const [repoUrl, setRepoUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [stack, setStack] = useState<string[]>([]);
  const [stackDraft, setStackDraft] = useState("");
  const [links, setLinks] = useState<VentureLink[]>([]);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [startedOn, setStartedOn] = useState(todayISO());
  const [targetDate, setTargetDate] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setStackDraft("");
    setLinkLabel("");
    setLinkUrl("");
    if (venture) {
      setName(venture.name);
      setDescription(venture.description ?? "");
      setStage(venture.stage);
      setKind(venture.kind);
      setPriority(venture.priority);
      setRepoUrl(venture.repo_url ?? "");
      setLiveUrl(venture.live_url ?? "");
      setStack(venture.tech_stack ?? []);
      setLinks(venture.links ?? []);
      setNotes(venture.notes ?? "");
      setStartedOn(venture.started_on);
      setTargetDate(venture.target_date ?? "");
    } else {
      setName("");
      setDescription("");
      setStage("idea");
      setKind("saas");
      setPriority("medium");
      setRepoUrl("");
      setLiveUrl("");
      setStack([]);
      setLinks([]);
      setNotes("");
      setStartedOn(todayISO());
      setTargetDate("");
    }
  }, [open, venture]);

  function addLink() {
    const url = linkUrl.trim();
    if (!url) return;
    const label = linkLabel.trim() || url.replace(/^https?:\/\//, "").slice(0, 40);
    setLinks((l) => [...l, { label, url }]);
    setLinkLabel("");
    setLinkUrl("");
  }

  function commitStack() {
    const value = stackDraft.trim();
    if (!value) return;
    if (!stack.includes(value)) setStack((s) => [...s, value]);
    setStackDraft("");
  }

  function onStackKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      commitStack();
    } else if (e.key === "Backspace" && !stackDraft && stack.length > 0) {
      setStack((s) => s.slice(0, -1));
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Informe o nome do projeto.");
      return;
    }
    const input: VentureInput = {
      name: name.trim(),
      description: description.trim() || null,
      stage,
      kind,
      priority,
      repo_url: repoUrl.trim() || null,
      live_url: liveUrl.trim() || null,
      links: linkUrl.trim()
        ? [
            ...links,
            {
              label:
                linkLabel.trim() ||
                linkUrl.trim().replace(/^https?:\/\//, "").slice(0, 40),
              url: linkUrl.trim(),
            },
          ]
        : links,
      tech_stack: stackDraft.trim()
        ? [...stack, stackDraft.trim()].filter((v, i, a) => a.indexOf(v) === i)
        : stack,
      notes: notes.trim() || null,
      started_on: startedOn,
      target_date: targetDate || null,
    };
    try {
      if (editing && venture) {
        await update.mutateAsync({ id: venture.id, input });
      } else {
        await create.mutateAsync(input);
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
      title={editing ? "Editar projeto" : "Novo projeto"}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="v-name">
            Nome do projeto *
          </label>
          <input
            id="v-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: SecondMind OS"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="v-stage">
              Estágio
            </label>
            <select
              id="v-stage"
              className="input"
              value={stage}
              onChange={(e) => setStage(e.target.value as VentureStage)}
            >
              {VENTURE_STAGES.map((s) => (
                <option key={s} value={s}>
                  {VENTURE_STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="v-kind">
              Tipo
            </label>
            <select
              id="v-kind"
              className="input"
              value={kind}
              onChange={(e) => setKind(e.target.value as VentureKind)}
            >
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {VENTURE_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <span className="label">Prioridade</span>
          <div className="grid grid-cols-3 gap-2">
            {PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={cn(
                  "rounded-lg border px-2 py-2 text-center text-xs transition-colors",
                  priority === p
                    ? "border-accent/40 bg-accent/10 text-white"
                    : "border-white/10 text-zinc-400 hover:bg-white/5",
                )}
              >
                {VENTURE_PRIORITY_LABELS[p]}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="v-start">
              Início
            </label>
            <input
              id="v-start"
              type="date"
              className="input"
              value={startedOn}
              onChange={(e) => setStartedOn(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="v-target">
              Meta de lançamento
            </label>
            <input
              id="v-target"
              type="date"
              className="input"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="v-repo">
              Repositório
            </label>
            <input
              id="v-repo"
              className="input"
              type="url"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/..."
            />
          </div>
          <div>
            <label className="label" htmlFor="v-live">
              Produção / URL
            </label>
            <input
              id="v-live"
              className="input"
              type="url"
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="v-stack">
            Stack / tecnologias
          </label>
          <div className="input flex flex-wrap items-center gap-1.5">
            {stack.map((tech) => (
              <span
                key={tech}
                className="flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 text-xs text-zinc-300"
              >
                {tech}
                <button
                  type="button"
                  onClick={() => setStack((s) => s.filter((t) => t !== tech))}
                  aria-label={`Remover ${tech}`}
                  className="text-zinc-500 hover:text-danger"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
            <input
              id="v-stack"
              className="min-w-24 flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-600"
              value={stackDraft}
              onChange={(e) => setStackDraft(e.target.value)}
              onKeyDown={onStackKey}
              onBlur={commitStack}
              placeholder={stack.length ? "" : "React, Node, Supabase…"}
            />
          </div>
          <p className="mt-1 text-[11px] text-zinc-600">
            Enter ou vírgula para adicionar.
          </p>
        </div>

        {/* Links extras */}
        <div>
          <span className="label">Links extras</span>
          {links.length > 0 && (
            <ul className="mb-2 space-y-1">
              {links.map((lnk, i) => (
                <li
                  key={`${lnk.url}-${i}`}
                  className="flex items-center gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-1.5 text-sm"
                >
                  <span className="shrink-0 text-zinc-300">{lnk.label}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-zinc-500">
                    {lnk.url}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLinks((l) => l.filter((_, j) => j !== i))}
                    aria-label={`Remover ${lnk.label}`}
                    className="shrink-0 text-zinc-500 hover:text-danger"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input
              className="input w-32 shrink-0"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Rótulo"
            />
            <input
              className="input flex-1"
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addLink();
                }
              }}
              placeholder="https://… (Figma, docs, board…)"
            />
            <button
              type="button"
              className="btn-ghost shrink-0"
              onClick={addLink}
              disabled={!linkUrl.trim()}
            >
              Add
            </button>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="v-desc">
            Descrição
          </label>
          <textarea
            id="v-desc"
            className="input min-h-20 resize-y"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Do que se trata, objetivo…"
          />
        </div>

        <div>
          <label className="label" htmlFor="v-notes">
            Notas
          </label>
          <textarea
            id="v-notes"
            className="input min-h-24 resize-y"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ideias, decisões, pendências, links de referência…"
          />
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "Salvando..." : editing ? "Salvar" : "Criar projeto"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

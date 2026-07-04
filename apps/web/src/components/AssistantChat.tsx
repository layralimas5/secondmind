import { useEffect, useRef, useState, type FormEvent } from "react";
import { motion } from "framer-motion";
import { Sparkles, Send, Check, Plus, CheckCircle2 } from "lucide-react";
import type {
  AssistantChatMessage,
  AssistantTaskProposal,
} from "@secondmind/shared";
import { useAssistantChat } from "@/hooks/useAssistant";
import { useCreateTask } from "@/hooks/useTasks";
import { cn } from "@/lib/cn";

interface ChatItem {
  role: "user" | "assistant";
  content: string;
  proposals?: AssistantTaskProposal[];
}

const SUGGESTIONS = [
  "O que devo priorizar hoje?",
  "Como está meu financeiro este mês?",
  "Quais recebimentos estão chegando?",
  "Tenho tarefas atrasadas?",
];

const PRIORITY_LABEL: Record<string, string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
  urgent: "Urgente",
};

function ProposalCard({ proposal }: { proposal: AssistantTaskProposal }) {
  const create = useCreateTask();
  const [done, setDone] = useState(false);

  async function confirm() {
    const due = proposal.due_date
      ? new Date(`${proposal.due_date}T12:00:00`).toISOString()
      : null;
    await create.mutateAsync({
      title: proposal.title,
      description: proposal.description ?? null,
      priority: proposal.priority ?? "medium",
      due_date: due,
    });
    setDone(true);
  }

  return (
    <div className="mt-2 rounded-xl border border-accent/20 bg-accent/[0.06] p-3">
      <div className="flex items-center gap-2 text-xs font-medium text-accent">
        <Plus size={13} /> Proposta de tarefa
      </div>
      <p className="mt-1 text-sm font-medium text-zinc-100">{proposal.title}</p>
      <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-zinc-500">
        {proposal.priority && (
          <span>Prioridade: {PRIORITY_LABEL[proposal.priority]}</span>
        )}
        {proposal.due_date && <span>Prazo: {proposal.due_date}</span>}
      </div>
      {proposal.description && (
        <p className="mt-1 text-xs text-zinc-400">{proposal.description}</p>
      )}
      <div className="mt-2">
        {done ? (
          <span className="inline-flex items-center gap-1 text-xs text-success">
            <CheckCircle2 size={13} /> Tarefa criada
          </span>
        ) : (
          <button
            onClick={confirm}
            disabled={create.isPending}
            className="btn-primary !py-1.5 text-xs"
          >
            <Check size={14} /> {create.isPending ? "Criando..." : "Criar tarefa"}
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Chat da assistente reutilizável — enche a altura do pai (`flex flex-col`).
 * Usado na página do Assistente e no Alfred flutuante.
 */
export function AssistantChat({
  className,
  greeting,
}: {
  className?: string;
  /** Mensagem inicial proativa da assistente (opcional). */
  greeting?: string;
}) {
  const [items, setItems] = useState<ChatItem[]>([]);
  const [input, setInput] = useState("");
  const chat = useAssistantChat();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [items, chat.isPending]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || chat.isPending) return;
    setInput("");
    const nextItems: ChatItem[] = [...items, { role: "user", content }];
    setItems(nextItems);

    const history: AssistantChatMessage[] = nextItems.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    try {
      const res = await chat.mutateAsync(history);
      setItems((prev) => [
        ...prev,
        { role: "assistant", content: res.reply, proposals: res.proposals },
      ]);
    } catch (err) {
      setItems((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? `Não consegui responder: ${err.message}`
              : "Erro ao falar com o assistente.",
        },
      ]);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto pr-1">
        {items.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent/10 text-accent">
              <Sparkles size={26} />
            </span>
            <div>
              <p className="text-base font-medium text-zinc-100">
                {greeting ?? "Sua segunda mente, agora com IA"}
              </p>
              <p className="mt-1 text-sm text-zinc-500">
                Ela enxerga seus dados reais. Comece por uma sugestão:
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => void send(s)}
                  className="rounded-full border border-white/10 px-3 py-1.5 text-sm text-zinc-300 transition-colors hover:border-accent/40 hover:text-white"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {items.map((m, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
              "flex",
              m.role === "user" ? "justify-end" : "justify-start",
            )}
          >
            <div
              className={cn(
                "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
                m.role === "user"
                  ? "bg-accent/15 text-zinc-100"
                  : "border border-white/5 bg-white/[0.02] text-zinc-200",
              )}
            >
              <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
              {m.proposals?.map((p, idx) => (
                <ProposalCard key={idx} proposal={p} />
              ))}
            </div>
          </motion.div>
        ))}

        {chat.isPending && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-2.5 text-sm text-zinc-500">
              <span className="inline-flex gap-1">
                <span className="animate-bounce">•</span>
                <span className="animate-bounce [animation-delay:0.15s]">•</span>
                <span className="animate-bounce [animation-delay:0.3s]">•</span>
              </span>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={onSubmit} className="mt-3 flex items-center gap-2">
        <input
          className="input"
          placeholder="Pergunte ao seu assistente..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={chat.isPending}
        />
        <button
          type="submit"
          className="btn-primary shrink-0"
          disabled={chat.isPending || !input.trim()}
          aria-label="Enviar"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}

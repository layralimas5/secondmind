import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, X } from "lucide-react";
import { isScheduledOn } from "@secondmind/shared";
import { AssistantChat } from "./AssistantChat";
import { useTasks } from "@/hooks/useTasks";
import { useRoutineItems, useRoutineToday } from "@/hooks/useRoutine";
import { todayISO } from "@/lib/format";

// De hora em hora. Para testar rápido, troque por 60_000 (1 min).
const HOUR_MS = 60 * 60_000;
const LAST_KEY = "smos:assistant-bubble:last";
// A bolha some sozinha depois de um tempo para não ficar no caminho.
const BUBBLE_TTL_MS = 30_000;

/**
 * Alfred flutuante: um botão no canto inferior direito, presente em todas as
 * telas, que abre o chat da assistente. De hora em hora ele traz uma bolha
 * proativa perguntando se já cuidou das suas coisas (tarefas) e da saúde
 * (rotina), e se oferece para ajudar.
 */
export function FloatingAssistant() {
  const [open, setOpen] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const tasks = useTasks();
  const routineItems = useRoutineItems();
  const routineToday = useRoutineToday();

  const { overdue, todayCount } = useMemo(() => {
    const today = todayISO();
    let overdue = 0;
    let todayCount = 0;
    for (const t of tasks.data ?? []) {
      if (t.status === "done" || !t.due_date) continue;
      const day = t.due_date.slice(0, 10);
      if (day < today) overdue += 1;
      else if (day === today) todayCount += 1;
    }
    return { overdue, todayCount };
  }, [tasks.data]);

  // Rotina/saúde de hoje: quantos hábitos programados faltam concluir.
  const { routinePending, healthExamples } = useMemo(() => {
    const done = routineToday.data ?? new Set<string>();
    const now = new Date();
    const todays = (routineItems.data ?? []).filter((it) =>
      isScheduledOn(it, now),
    );
    const pending = todays.filter((it) => !done.has(it.id));
    return {
      routinePending: pending.length,
      healthExamples: pending.slice(0, 2).map((it) => it.title),
    };
  }, [routineItems.data, routineToday.data]);

  // Mensagem carinhosa combinando saúde (rotina) + tarefas + oferta de ajuda.
  const message = useMemo(() => {
    const parts: string[] = [];

    if (routinePending > 0) {
      const ex = healthExamples.join(", ");
      parts.push(
        `Já cuidou de você hoje? Faltam ${routinePending} hábito${
          routinePending > 1 ? "s" : ""
        } da sua rotina${ex ? ` (${ex})` : ""}.`,
      );
    } else if ((routineItems.data ?? []).length > 0) {
      parts.push("Você já cuidou da sua rotina de hoje. 👏");
    }

    if (overdue > 0) {
      parts.push(`Tem ${overdue} tarefa${overdue > 1 ? "s" : ""} atrasada${overdue > 1 ? "s" : ""}.`);
    } else if (todayCount > 0) {
      parts.push(
        `${todayCount} tarefa${todayCount > 1 ? "s" : ""} ainda para hoje.`,
      );
    } else {
      parts.push("Suas tarefas de hoje estão em dia.");
    }

    parts.push("Posso ajudar em algo?");
    return parts.join(" ");
  }, [routinePending, healthExamples, routineItems.data, overdue, todayCount]);

  const hasAlert = overdue > 0 || todayCount > 0 || routinePending > 0;

  // Relógio de hora em hora (persiste em localStorage, sobrevive a reload).
  useEffect(() => {
    if (tasks.isLoading || routineItems.isLoading) return;

    function check() {
      const raw = localStorage.getItem(LAST_KEY);
      const last = raw ? Number(raw) : 0;
      const now = Date.now();
      if (!last) {
        // Primeira vez: agenda a próxima hora, sem interromper de cara.
        localStorage.setItem(LAST_KEY, String(now));
        return;
      }
      if (now - last >= HOUR_MS) {
        localStorage.setItem(LAST_KEY, String(now));
        if (!open) setBubble(message);
      }
    }

    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [tasks.isLoading, routineItems.isLoading, message, open]);

  // Saudação proativa uma vez por sessão, logo após carregar os dados.
  useEffect(() => {
    if (tasks.isLoading || routineItems.isLoading) return;
    if (sessionStorage.getItem("smos:alfred-hi")) return;
    sessionStorage.setItem("smos:alfred-hi", "1");
    const timer = setTimeout(() => setBubble(message), 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks.isLoading, routineItems.isLoading]);

  // Auto-dismiss da bolha para não ficar parada na tela.
  useEffect(() => {
    if (!bubble || open) return;
    const timer = setTimeout(() => setBubble(null), BUBBLE_TTL_MS);
    return () => clearTimeout(timer);
  }, [bubble, open]);

  function openPanel() {
    setBubble(null);
    setOpen(true);
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {/* Painel do chat */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="card flex h-[32rem] max-h-[calc(100vh-7rem)] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col p-4"
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/15 text-accent">
                  <Sparkles size={16} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-white">Assistente</p>
                  <p className="text-[11px] text-zinc-500">
                    Ciente de tudo · pronto pra ajudar
                  </p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Fechar"
                className="btn-ghost h-8 w-8 !p-0"
              >
                <X size={16} />
              </button>
            </div>
            <AssistantChat className="flex-1" greeting="Como posso ajudar agora?" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bolha proativa */}
      <AnimatePresence>
        {!open && bubble && (
          <motion.button
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            onClick={openPanel}
            className="max-w-[16rem] rounded-2xl rounded-br-sm border border-white/10 bg-ink-900 px-3.5 py-2.5 text-left text-sm text-zinc-200 shadow-xl"
          >
            {bubble}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Botão flutuante */}
      {!open && (
        <button
          onClick={openPanel}
          aria-label="Falar com o assistente"
          className="relative grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br from-accent to-accent-soft text-ink-950 shadow-xl transition-transform hover:scale-105"
        >
          <Sparkles size={24} />
          {hasAlert && (
            <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-ink-950 bg-danger" />
          )}
        </button>
      )}
    </div>
  );
}

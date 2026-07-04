import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { addDays, format } from "date-fns";
import {
  AlarmClock,
  ArrowUpRight,
  CalendarDays,
  CheckSquare,
  TrendingDown,
} from "lucide-react";
import type { CalendarEvent, Task, Transaction } from "@secondmind/shared";
import { Modal } from "./Modal";
import { useNotifications } from "@/notifications/NotificationsProvider";
import { useTasks } from "@/hooks/useTasks";
import { useUpcomingEvents } from "@/hooks/useEvents";
import { useTransactions } from "@/hooks/useFinance";
import { formatCurrency, formatTime, todayISO } from "@/lib/format";

// TEMPORÁRIO (teste): 1 minuto. Voltar para 60 * 60_000 (1 hora) depois.
const HOUR_MS = 60_000;
const LAST_KEY = "smos:hourly-reminder:last";

function dayOf(iso: string): string {
  return format(new Date(iso), "yyyy-MM-dd");
}

/**
 * Lembrete de hora em hora: dispara um toast do sistema (te alcança mesmo em
 * outra aba) e abre um painel central com as pendências do dia e da semana.
 * O relógio usa localStorage para sobreviver a recarregamentos da página.
 */
export function HourlyReminder() {
  const { desktopPermission } = useNotifications();
  const tasks = useTasks();
  const events = useUpcomingEvents(14);
  const txs = useTransactions(200);
  const [open, setOpen] = useState(false);
  // Lembrete que disparou enquanto a aba estava oculta — abre ao voltar.
  const pendingRef = useRef(false);

  const data = useMemo(() => {
    const today = todayISO();
    const weekEnd = format(addDays(new Date(), 7), "yyyy-MM-dd");

    const pending = (tasks.data ?? []).filter(
      (t) => t.status !== "done" && t.due_date,
    );
    const overdue = pending.filter((t) => dayOf(t.due_date!) < today);
    const todayTasks = pending.filter((t) => dayOf(t.due_date!) === today);
    const weekTasks = pending.filter((t) => {
      const d = dayOf(t.due_date!);
      return d > today && d <= weekEnd;
    });

    const evs = events.data ?? [];
    const todayEvents = evs.filter((e) => dayOf(e.starts_at) === today);
    const weekEvents = evs.filter((e) => {
      const d = dayOf(e.starts_at);
      return d > today && d <= weekEnd;
    });

    const expenses = (txs.data ?? []).filter(
      (t) => !t.savings && t.kind === "expense",
    );
    const todayBills = expenses.filter((t) => t.occurred_on === today);
    const weekBills = expenses.filter(
      (t) => t.occurred_on > today && t.occurred_on <= weekEnd,
    );

    return {
      overdue,
      todayTasks,
      weekTasks,
      todayEvents,
      weekEvents,
      todayBills,
      weekBills,
    };
  }, [tasks.data, events.data, txs.data]);

  const summary = useMemo(() => {
    const dayCount =
      data.overdue.length + data.todayTasks.length + data.todayEvents.length + data.todayBills.length;
    const weekCount =
      data.weekTasks.length + data.weekEvents.length + data.weekBills.length;
    if (dayCount === 0 && weekCount === 0)
      return "Tudo em dia por aqui. Nada pendente para hoje ou esta semana.";
    const parts: string[] = [];
    if (data.overdue.length) parts.push(`${data.overdue.length} atrasada(s)`);
    if (data.todayTasks.length) parts.push(`${data.todayTasks.length} tarefa(s) hoje`);
    if (data.todayEvents.length) parts.push(`${data.todayEvents.length} compromisso(s)`);
    if (data.todayBills.length) parts.push(`${data.todayBills.length} conta(s) hoje`);
    const dayLine = parts.length ? `Hoje: ${parts.join(", ")}.` : "Hoje sem pendências.";
    return `${dayLine} Esta semana: ${weekCount} item(ns).`;
  }, [data]);

  // Relógio: verifica a cada minuto se já passou 1h desde o último lembrete.
  useEffect(() => {
    if (tasks.isLoading) return;

    function fire() {
      const hidden =
        typeof document !== "undefined" && document.visibilityState !== "visible";

      // Toast do sistema — é o que alcança em outra aba/janela ou minimizado.
      if (desktopPermission === "granted") {
        try {
          const n = new Notification("Pendências — dia e semana", {
            body: summary,
            tag: "hourly-reminder",
          });
          n.onclick = () => {
            window.focus();
            setOpen(true);
            n.close();
          };
        } catch {
          /* navegador bloqueou */
        }
      }

      // Painel central só faz sentido na aba do sistema: abre agora se ela
      // estiver à vista, senão fica pendente e abre quando você voltar.
      if (hidden) pendingRef.current = true;
      else setOpen(true);
    }

    function check() {
      const raw = localStorage.getItem(LAST_KEY);
      const last = raw ? Number(raw) : 0;
      const now = Date.now();
      if (!last) {
        // Primeira vez: agenda o próximo, sem abrir de cara.
        localStorage.setItem(LAST_KEY, String(now));
        return;
      }
      if (now - last >= HOUR_MS) {
        localStorage.setItem(LAST_KEY, String(now));
        fire();
      }
    }

    check();
    const id = setInterval(check, 10_000); // TEMPORÁRIO (teste): checa a cada 10s
    return () => clearInterval(id);
  }, [tasks.isLoading, summary, desktopPermission]);

  // Ao voltar para a aba do sistema, abre o painel que ficou pendente.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible" && pendingRef.current) {
        pendingRef.current = false;
        setOpen(true);
      }
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const nothing =
    data.overdue.length === 0 &&
    data.todayTasks.length === 0 &&
    data.todayEvents.length === 0 &&
    data.todayBills.length === 0 &&
    data.weekTasks.length === 0 &&
    data.weekEvents.length === 0 &&
    data.weekBills.length === 0;

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Suas pendências">
      <div className="space-y-5">
        <p className="flex items-center gap-2 text-sm text-zinc-400">
          <AlarmClock size={16} className="text-accent" />
          Lembrete de hora em hora — o que precisa da sua atenção.
        </p>

        {nothing ? (
          <p className="rounded-xl border border-white/5 bg-white/[0.02] px-4 py-6 text-center text-sm text-zinc-400">
            Tudo em dia. Nada pendente para hoje ou esta semana. 🎉
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <ReminderColumn
              title="Hoje"
              accent="text-accent"
              tasks={[...data.overdue, ...data.todayTasks]}
              overdueCount={data.overdue.length}
              events={data.todayEvents}
              bills={data.todayBills}
            />
            <ReminderColumn
              title="Esta semana"
              accent="text-zinc-300"
              tasks={data.weekTasks}
              overdueCount={0}
              events={data.weekEvents}
              bills={data.weekBills}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-4">
          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              to="/tarefas"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-accent hover:text-accent-soft"
            >
              Tarefas <ArrowUpRight size={12} />
            </Link>
            <Link
              to="/agenda"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-accent hover:text-accent-soft"
            >
              Agenda <ArrowUpRight size={12} />
            </Link>
            <Link
              to="/financeiro"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 text-accent hover:text-accent-soft"
            >
              Financeiro <ArrowUpRight size={12} />
            </Link>
          </div>
          <button className="btn-primary" onClick={() => setOpen(false)}>
            Entendi
          </button>
        </div>
      </div>
    </Modal>
  );
}

function ReminderColumn({
  title,
  accent,
  tasks,
  overdueCount,
  events,
  bills,
}: {
  title: string;
  accent: string;
  tasks: Task[];
  overdueCount: number;
  events: CalendarEvent[];
  bills: Transaction[];
}) {
  const empty = tasks.length === 0 && events.length === 0 && bills.length === 0;
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
      <p className={`mb-3 text-sm font-semibold ${accent}`}>{title}</p>
      {empty ? (
        <p className="text-xs text-zinc-600">Nada pendente.</p>
      ) : (
        <div className="space-y-3">
          {tasks.length > 0 && (
            <Group
              icon={<CheckSquare size={13} />}
              label={
                overdueCount > 0
                  ? `Tarefas (${overdueCount} atrasada${overdueCount > 1 ? "s" : ""})`
                  : "Tarefas"
              }
              items={tasks.slice(0, 4).map((t) => t.title)}
              extra={tasks.length - Math.min(tasks.length, 4)}
            />
          )}
          {events.length > 0 && (
            <Group
              icon={<CalendarDays size={13} />}
              label="Compromissos"
              items={events
                .slice(0, 4)
                .map(
                  (e) =>
                    `${e.all_day ? "dia" : formatTime(e.starts_at)} · ${e.title}`,
                )}
              extra={events.length - Math.min(events.length, 4)}
            />
          )}
          {bills.length > 0 && (
            <Group
              icon={<TrendingDown size={13} />}
              label="Contas a pagar"
              items={bills
                .slice(0, 4)
                .map(
                  (b) =>
                    `${formatCurrency(b.amount_cents, b.currency)} · ${b.description || b.category || "Despesa"}`,
                )}
              extra={bills.length - Math.min(bills.length, 4)}
            />
          )}
        </div>
      )}
    </div>
  );
}

function Group({
  icon,
  label,
  items,
  extra,
}: {
  icon: React.ReactNode;
  label: string;
  items: string[];
  extra: number;
}) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
        {icon} {label}
      </p>
      <ul className="space-y-0.5">
        {items.map((it, i) => (
          <li key={i} className="truncate text-sm text-zinc-200">
            • {it}
          </li>
        ))}
        {extra > 0 && (
          <li className="text-xs text-zinc-600">+{extra} mais</li>
        )}
      </ul>
    </div>
  );
}

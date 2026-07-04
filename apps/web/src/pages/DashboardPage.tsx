import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  CalendarDays,
  CalendarClock,
  TrendingUp,
  TrendingDown,
  Wallet,
  CheckSquare,
  ArrowRight,
  MapPin,
  ArrowUpRight,
  Sparkles,
  Bell,
  HeartPulse,
  ListTodo,
} from "lucide-react";
import type { Transaction } from "@secondmind/shared";
import { SectionCard, EmptyState } from "@/components/ui";
import { KpiCard, fadeItem } from "@/components/KpiCard";
import { TaskItem } from "@/components/TaskItem";
import { AreaTrend } from "@/components/charts/AreaTrend";
import { MiniDonut } from "@/components/charts/MiniDonut";
import { useDashboard } from "@/hooks/useDashboard";
import { useDailyBriefing } from "@/hooks/useAssistant";
import { DailyBriefingModal } from "@/components/DailyBriefingModal";
import { useToggleTask } from "@/hooks/useTasks";
import {
  useRoutineItems,
  useRoutineToday,
  useToggleRoutine,
} from "@/hooks/useRoutine";
import { RoutineChecklist } from "@/components/RoutineChecklist";
import {
  formatDayLabel,
  formatTime,
  formatFullDate,
  formatDateBR,
  formatCurrency,
} from "@/lib/format";

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07 } },
};

// `n` chega em reais (centavos/100); formata como moeda sem dividir de novo.
const reais = (n: number) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(n);

function PaymentMiniRow({ t }: { t: Transaction }) {
  const income = t.kind === "income";
  return (
    <li className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/5">
      <span
        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
          income ? "bg-success/15 text-success" : "bg-danger/15 text-danger"
        }`}
      >
        {income ? <TrendingUp size={15} /> : <TrendingDown size={15} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-zinc-200">
          {t.description || t.category || (income ? "Receita" : "Despesa")}
        </p>
        <p className="text-[11px] text-zinc-500">{formatDateBR(t.occurred_on)}</p>
      </div>
      <p
        className={`shrink-0 text-sm font-semibold tabular-nums ${
          income ? "text-success" : "text-danger"
        }`}
      >
        {income ? "+" : "−"}
        {formatCurrency(t.amount_cents, t.currency)}
      </p>
    </li>
  );
}

export function DashboardPage() {
  const d = useDashboard();
  const briefing = useDailyBriefing();
  const [briefingOpen, setBriefingOpen] = useState(false);
  const toggleTask = useToggleTask();
  const routineItems = useRoutineItems();
  const routineToday = useRoutineToday();
  const toggleRoutine = useToggleRoutine();

  // Mostra o relatório do dia só UMA vez por dia (persiste entre sessões).
  useEffect(() => {
    if (d.loading) return;
    const key = `smos:briefing:${new Date().toISOString().slice(0, 10)}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
    setBriefingOpen(true);
  }, [d.loading]);

  const summarySentence =
    d.pendingTasks.length === 0 && d.eventsToday === 0
      ? "Sem pendências por agora. Bom momento para planejar."
      : `Você tem ${d.pendingTasks.length} ${
          d.pendingTasks.length === 1 ? "task pendente" : "tasks pendentes"
        } e ${d.eventsToday} ${
          d.eventsToday === 1 ? "evento" : "eventos"
        } hoje.`;

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="space-y-6"
    >
      {/* Faixa de resumo */}
      <motion.div
        variants={fadeItem}
        className="card relative overflow-hidden p-6"
      >
        <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />
        <div className="flex items-center gap-2 text-accent">
          <Sparkles size={16} />
          <span className="text-xs font-medium uppercase tracking-wider">
            Sua segunda mente
          </span>
        </div>
        <p className="mt-2 max-w-xl text-lg font-medium text-zinc-100 text-pretty">
          {summarySentence}
        </p>
        <button
          onClick={() => setBriefingOpen(true)}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-3 py-1.5 text-sm text-accent transition hover:bg-accent/15"
        >
          <Sparkles size={14} /> Ver relatório do dia
        </button>
      </motion.div>

      {/* Lembrete de hoje: rotina + tarefas do dia */}
      <motion.div variants={fadeItem} className="card p-5">
        <div className="mb-4 flex items-center gap-2">
          <Bell size={16} className="text-accent" />
          <h2 className="text-sm font-semibold text-zinc-200">
            Lembrete de hoje
          </h2>
          <span className="ml-auto text-xs capitalize text-zinc-500">
            {formatFullDate()}
          </span>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          {/* Rotina */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-zinc-500">
              <HeartPulse size={13} /> Rotina
            </div>
            {(routineItems.data ?? []).length > 0 ? (
              <RoutineChecklist
                items={routineItems.data ?? []}
                done={routineToday.data ?? new Set<string>()}
                onToggle={(item, next) =>
                  toggleRoutine.mutate({ itemId: item.id, done: next })
                }
                pending={toggleRoutine.isPending}
              />
            ) : (
              <Link
                to="/rotina"
                className="inline-flex items-center gap-1 text-sm text-accent hover:text-accent-soft"
              >
                Monte sua rotina <ArrowRight size={13} />
              </Link>
            )}
          </div>

          {/* Tarefas do dia */}
          <div className="md:border-l md:border-white/5 md:pl-6">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-zinc-500">
              <ListTodo size={13} /> Tarefas do dia
            </div>
            {d.todaysTasks.length === 0 ? (
              <p className="py-2 text-sm text-zinc-500">
                Sem tarefas com prazo para hoje. 🎉
              </p>
            ) : (
              <div className="flex flex-col">
                {d.todaysTasks.map((t) => (
                  <TaskItem key={t.id} task={t} onToggle={toggleTask.mutate} />
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* KPIs */}
      <motion.div
        variants={container}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <KpiCard
          label="Saldo do mês"
          value={d.balanceCents / 100}
          format={reais}
          tone={d.balanceCents >= 0 ? "gold" : "danger"}
          icon={<Wallet size={17} />}
          hint="receitas − despesas"
        />
        <KpiCard
          label="Receitas"
          value={d.incomeCents / 100}
          format={reais}
          icon={<TrendingUp size={17} />}
          hint="no mês atual"
        />
        <KpiCard
          label="Despesas"
          value={d.expenseCents / 100}
          format={reais}
          tone="danger"
          icon={<TrendingDown size={17} />}
          hint="no mês atual"
        />
        <KpiCard
          label="Tasks concluídas"
          value={d.tasksPct}
          format={(n) => `${Math.round(n)}%`}
          icon={<CheckSquare size={17} />}
          hint={`${d.tasksDone} de ${d.tasksTotal}`}
        />
      </motion.div>

      {/* Gráficos */}
      <div className="grid gap-6 lg:grid-cols-3">
        <motion.div variants={fadeItem} className="lg:col-span-2">
          <SectionCard
            title="Fluxo financeiro · últimos 14 dias"
            action={
              <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-accent" /> Receita
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-zinc-500" /> Despesa
                </span>
              </div>
            }
          >
            <AreaTrend data={d.series} />
          </SectionCard>
        </motion.div>

        <motion.div variants={fadeItem}>
          <SectionCard title="Receita × Despesa" className="h-full">
            <MiniDonut
              incomeCents={d.incomeCents}
              expenseCents={d.expenseCents}
            />
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-zinc-400">
                  <span className="h-2 w-2 rounded-full bg-accent" /> Receitas
                </span>
                <span className="font-medium text-zinc-100">
                  {reais(d.incomeCents / 100)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-zinc-400">
                  <span className="h-2 w-2 rounded-full bg-zinc-500" /> Despesas
                </span>
                <span className="font-medium text-zinc-100">
                  {reais(d.expenseCents / 100)}
                </span>
              </div>
            </div>
          </SectionCard>
        </motion.div>
      </div>

      {/* Agenda de hoje · recebimentos do mês · vencimentos da semana */}
      <div className="grid gap-6 lg:grid-cols-3">
        <motion.div variants={fadeItem}>
          <SectionCard
            title="Agenda de hoje"
            className="h-full"
            action={
              <Link
                to="/agenda"
                className="flex items-center gap-1 text-xs text-accent hover:text-accent-soft"
              >
                Abrir <ArrowUpRight size={13} />
              </Link>
            }
          >
            {d.todaysEvents.length === 0 ? (
              <EmptyState
                icon={<CalendarDays size={24} />}
                title="Nada na agenda"
                hint="Conecte o Google Calendar para ver seus eventos."
              />
            ) : (
              <ul className="flex flex-col gap-1">
                {d.todaysEvents.map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/5"
                  >
                    <div className="w-12 shrink-0 text-right text-xs font-medium text-zinc-300">
                      {ev.all_day ? "dia" : formatTime(ev.starts_at)}
                    </div>
                    <span className="h-8 w-px bg-accent/40" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-zinc-200">
                        {ev.title}
                      </p>
                      {ev.location && (
                        <p className="flex items-center gap-1 truncate text-[11px] text-zinc-500">
                          <MapPin size={11} /> {ev.location}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[11px] text-zinc-600">
              {d.eventsToday > 0
                ? `${d.eventsToday} ${d.eventsToday === 1 ? "evento" : "eventos"} hoje · ${formatDayLabel(new Date().toISOString())}`
                : "Sem eventos para hoje."}
            </p>
          </SectionCard>
        </motion.div>

        {/* Próximos recebimentos do mês (receitas) */}
        <motion.div variants={fadeItem}>
          <SectionCard
            title="Próximos recebimentos do mês"
            className="h-full"
            action={
              <Link
                to="/financeiro"
                className="flex items-center gap-1 text-xs text-accent hover:text-accent-soft"
              >
                Financeiro <ArrowUpRight size={13} />
              </Link>
            }
          >
            {d.upcomingPayments.length === 0 ? (
              <EmptyState
                icon={<CalendarClock size={24} />}
                title="Nada a receber"
                hint="Receitas com data futura no mês aparecem aqui até caírem."
              />
            ) : (
              <ul className="flex flex-col gap-1">
                {d.upcomingPayments.map((t) => (
                  <PaymentMiniRow key={t.id} t={t} />
                ))}
              </ul>
            )}
          </SectionCard>
        </motion.div>

        {/* Próximos vencimentos da semana (despesas) */}
        <motion.div variants={fadeItem}>
          <SectionCard
            title="Próximos vencimentos"
            className="h-full"
            action={
              <Link
                to="/financeiro"
                className="flex items-center gap-1 text-xs text-accent hover:text-accent-soft"
              >
                Financeiro <ArrowUpRight size={13} />
              </Link>
            }
          >
            {d.upcomingExpenses.length === 0 ? (
              <EmptyState
                icon={<CalendarClock size={24} />}
                title="Nada a vencer"
                hint="Despesas que vencem nos próximos 7 dias aparecem aqui."
              />
            ) : (
              <ul className="flex flex-col gap-1">
                {d.upcomingExpenses.map((t) => (
                  <PaymentMiniRow key={t.id} t={t} />
                ))}
              </ul>
            )}
            <p className="mt-3 text-[11px] text-zinc-600">Próximos 7 dias.</p>
          </SectionCard>
        </motion.div>
      </div>

      <DailyBriefingModal
        open={briefingOpen}
        onClose={() => setBriefingOpen(false)}
        intro={briefing.data?.report}
        introLoading={briefing.isLoading}
        tasksToday={d.todaysTasks}
        overdue={d.overdueTasks}
        events={d.todaysEvents}
        receivables={d.upcomingPayments}
        finance={{
          income: d.incomeCents,
          expense: d.expenseCents,
          balance: d.balanceCents,
        }}
      />
    </motion.div>
  );
}

import { useMemo } from "react";
import {
  eachDayOfInterval,
  format,
  isSameDay,
  isToday,
  subDays,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import type { CalendarEvent, Task, Transaction } from "@secondmind/shared";
import { useTasks } from "./useTasks";
import { useTransactions, useMonthSummary } from "./useFinance";
import { useUpcomingEvents } from "./useEvents";

export interface DaySeriesPoint {
  date: string; // dd/MM curto
  income: number; // em reais
  expense: number; // em reais
}

export interface DashboardData {
  loading: boolean;
  // KPIs
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
  tasksTotal: number;
  tasksDone: number;
  tasksPct: number; // 0..100
  // séries / listas
  series: DaySeriesPoint[];
  pendingTasks: Task[];
  todaysTasks: Task[];
  todaysEvents: CalendarEvent[];
  eventsToday: number;
  upcomingEvents: CalendarEvent[];
  upcomingPayments: Transaction[];
}

function buildSeries(txs: Transaction[], days = 14): DaySeriesPoint[] {
  const end = new Date();
  const start = subDays(end, days - 1);
  const allDays = eachDayOfInterval({ start, end });

  return allDays.map((day) => {
    let income = 0;
    let expense = 0;
    for (const t of txs) {
      const tDate = new Date(`${t.occurred_on}T00:00:00`);
      if (isSameDay(tDate, day)) {
        if (t.kind === "income") income += t.amount_cents;
        else expense += t.amount_cents;
      }
    }
    return {
      date: format(day, "dd/MM", { locale: ptBR }),
      income: income / 100,
      expense: expense / 100,
    };
  });
}

export function useDashboard(): DashboardData {
  const tasks = useTasks();
  const txs = useTransactions(500);
  const summary = useMonthSummary();
  const events = useUpcomingEvents(14);

  return useMemo(() => {
    const taskList = tasks.data ?? [];
    const tasksTotal = taskList.length;
    const tasksDone = taskList.filter((t) => t.status === "done").length;
    const tasksPct = tasksTotal === 0 ? 0 : Math.round((tasksDone / tasksTotal) * 100);

    const eventList = events.data ?? [];
    const todaysEvents = eventList.filter((e) => isToday(new Date(e.starts_at)));
    // Próximos eventos: a partir de amanhã, nos próximos 7 dias.
    const in7Days = new Date();
    in7Days.setDate(in7Days.getDate() + 7);
    const upcomingEvents = eventList.filter((e) => {
      const d = new Date(e.starts_at);
      return !isToday(d) && d <= in7Days;
    });

    // Tarefas do dia: pendentes com vencimento até hoje (hoje + atrasadas).
    const todayStr = format(new Date(), "yyyy-MM-dd");
    const todaysTasks = taskList.filter(
      (t) =>
        t.status !== "done" &&
        t.due_date != null &&
        format(new Date(t.due_date), "yyyy-MM-dd") <= todayStr,
    );

    // Recebimentos/pagamentos agendados: transações com data futura.
    // Mesma fonte do Financeiro, então dashboard e aba ficam sincronizados.
    const upcomingPayments = (txs.data ?? [])
      .filter((t) => t.occurred_on > todayStr)
      .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))
      .slice(0, 6);

    return {
      loading:
        tasks.isLoading ||
        txs.isLoading ||
        summary.isLoading ||
        events.isLoading,
      incomeCents: summary.data?.income_cents ?? 0,
      expenseCents: summary.data?.expense_cents ?? 0,
      balanceCents: summary.data?.balance_cents ?? 0,
      tasksTotal,
      tasksDone,
      tasksPct,
      series: buildSeries(txs.data ?? []),
      pendingTasks: taskList.filter((t) => t.status !== "done"),
      todaysTasks,
      todaysEvents,
      eventsToday: todaysEvents.length,
      upcomingEvents,
      upcomingPayments,
    };
  }, [
    tasks.data,
    tasks.isLoading,
    txs.data,
    txs.isLoading,
    summary.data,
    summary.isLoading,
    events.data,
    events.isLoading,
  ]);
}

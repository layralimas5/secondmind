import { useMemo } from "react";
import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isToday,
  subDays,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import type { CalendarEvent, Task, Transaction } from "@secondmind/shared";
import { useTasks } from "./useTasks";
import {
  useTransactions,
  useMonthSummary,
  useAccountBalance,
} from "./useFinance";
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
  balanceCents: number; // resultado do mês (receitas − despesas)
  accountBalanceCents: number; // saldo real da conta (acumulado)
  tasksTotal: number;
  tasksDone: number;
  tasksPct: number; // 0..100
  // séries / listas
  series: DaySeriesPoint[];
  pendingTasks: Task[];
  todaysTasks: Task[];
  weekTasks: Task[]; // pendentes com prazo no resto da semana (após hoje)
  overdueTasks: Task[];
  todaysEvents: CalendarEvent[];
  eventsToday: number;
  upcomingPayments: Transaction[]; // recebimentos (receitas) do mês
  upcomingExpenses: Transaction[]; // vencimentos (despesas) da semana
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
        else if (t.paid_at) expense += t.amount_cents; // só despesa paga conta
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
  const accountBalance = useAccountBalance();
  const events = useUpcomingEvents(14);

  return useMemo(() => {
    const taskList = tasks.data ?? [];
    const tasksTotal = taskList.length;
    const tasksDone = taskList.filter((t) => t.status === "done").length;
    const tasksPct = tasksTotal === 0 ? 0 : Math.round((tasksDone / tasksTotal) * 100);

    const eventList = events.data ?? [];
    const todaysEvents = eventList.filter((e) => isToday(new Date(e.starts_at)));

    // Tarefas do dia: pendentes com vencimento até hoje (hoje + atrasadas).
    const todayStr = format(new Date(), "yyyy-MM-dd");
    const todaysTasks = taskList.filter(
      (t) =>
        t.status !== "done" &&
        t.due_date != null &&
        format(new Date(t.due_date), "yyyy-MM-dd") <= todayStr,
    );
    const overdueTasks = taskList.filter(
      (t) =>
        t.status !== "done" &&
        t.due_date != null &&
        format(new Date(t.due_date), "yyyy-MM-dd") < todayStr,
    );

    // Tarefas da SEMANA: pendentes com prazo depois de hoje até o fim da
    // semana corrente (domingo). Não repetem as "de hoje".
    const endOfWeekStr = format(
      endOfWeek(new Date(), { weekStartsOn: 1 }),
      "yyyy-MM-dd",
    );
    const weekTasks = taskList
      .filter((t) => {
        if (t.status === "done" || t.due_date == null) return false;
        const due = format(new Date(t.due_date), "yyyy-MM-dd");
        return due > todayStr && due <= endOfWeekStr;
      })
      .sort((a, b) => (a.due_date! < b.due_date! ? -1 : 1));

    // Recebimentos (RECEITAS) agendados do MÊS atual: entre amanhã e o fim do
    // mês corrente. Os de meses seguintes ficam só no Financeiro.
    const endOfMonthStr = format(endOfMonth(new Date()), "yyyy-MM-dd");
    const upcomingPayments = (txs.data ?? [])
      .filter(
        (t) =>
          !t.savings &&
          t.kind === "income" &&
          t.occurred_on > todayStr &&
          t.occurred_on <= endOfMonthStr,
      )
      .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on))
      .slice(0, 6);

    // Vencimentos (DESPESAS) a pagar: tudo que ainda não foi quitado e vence
    // até 7 dias à frente — inclui as já vencidas (atrasadas) que seguem abertas.
    const weekAheadStr = format(addDays(new Date(), 7), "yyyy-MM-dd");
    const upcomingExpenses = (txs.data ?? [])
      .filter(
        (t) =>
          !t.savings &&
          t.kind === "expense" &&
          !t.paid_at &&
          t.occurred_on <= weekAheadStr,
      )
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
      accountBalanceCents: accountBalance.data ?? 0,
      tasksTotal,
      tasksDone,
      tasksPct,
      series: buildSeries((txs.data ?? []).filter((t) => !t.savings)),
      pendingTasks: taskList.filter((t) => t.status !== "done"),
      todaysTasks,
      weekTasks,
      overdueTasks,
      todaysEvents,
      eventsToday: todaysEvents.length,
      upcomingPayments,
      upcomingExpenses,
    };
  }, [
    tasks.data,
    tasks.isLoading,
    txs.data,
    txs.isLoading,
    summary.data,
    summary.isLoading,
    accountBalance.data,
    events.data,
    events.isLoading,
  ]);
}

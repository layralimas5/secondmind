import type { ReactNode } from "react";
import {
  Sparkles,
  CheckSquare,
  AlertTriangle,
  CalendarClock,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { CalendarEvent, Task, Transaction } from "@secondmind/shared";
import { Modal } from "./Modal";
import { formatTime, formatDateBR, formatCurrency } from "@/lib/format";
import { cn } from "@/lib/cn";

interface Finance {
  income: number;
  expense: number;
  balance: number;
}

function Stat({
  value,
  label,
  tone,
}: {
  value: string;
  label: string;
  tone?: "danger" | "success";
}) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5">
      <p
        className={cn(
          "text-lg font-semibold tabular-nums",
          tone === "danger"
            ? "text-danger"
            : tone === "success"
              ? "text-success"
              : "text-zinc-100",
        )}
      >
        {value}
      </p>
      <p className="text-[11px] text-zinc-500">{label}</p>
    </div>
  );
}

function Row({
  icon,
  title,
  tone,
  children,
}: {
  icon: ReactNode;
  title: string;
  tone?: "danger";
  children: ReactNode;
}) {
  return (
    <div className="p-3.5">
      <h3
        className={cn(
          "mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide",
          tone === "danger" ? "text-danger/80" : "text-zinc-500",
        )}
      >
        {icon}
        {title}
      </h3>
      {children}
    </div>
  );
}

function TaskList({ tasks, overdue }: { tasks: Task[]; overdue?: boolean }) {
  return (
    <ul className="space-y-1.5">
      {tasks.map((t) => (
        <li key={t.id} className="flex items-center gap-2 text-sm text-zinc-200">
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              overdue ? "bg-danger" : "bg-accent",
            )}
          />
          <span className="min-w-0 flex-1 truncate">{t.title}</span>
          {overdue && t.due_date && (
            <span className="shrink-0 text-[11px] text-danger">
              venceu {formatDateBR(t.due_date.slice(0, 10))}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Notificação inicial: saudação da assistente + relatório do dia em seções. */
export function DailyBriefingModal({
  open,
  onClose,
  intro,
  introLoading,
  tasksToday,
  overdue,
  events,
  receivables,
  finance,
}: {
  open: boolean;
  onClose: () => void;
  intro?: string;
  introLoading: boolean;
  tasksToday: Task[];
  overdue: Task[];
  events: CalendarEvent[];
  receivables: Transaction[];
  finance: Finance;
}) {
  const toReceive = receivables.reduce((s, t) => s + t.amount_cents, 0);

  return (
    <Modal open={open} onClose={onClose} title="Seu relatório do dia">
      <div className="space-y-4">
        {/* Saudação da assistente */}
        <div className="flex items-start gap-3 rounded-xl border border-accent/15 bg-accent/[0.06] p-3.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent">
            <Sparkles size={17} />
          </span>
          <p className="min-w-0 flex-1 text-sm leading-relaxed text-zinc-200">
            {introLoading && !intro
              ? "Bom dia! Aqui está o seu dia."
              : (intro ?? "Aqui está o seu dia.")}
          </p>
        </div>

        {/* Indicadores rápidos */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat value={String(tasksToday.length)} label="Tarefas hoje" />
          <Stat
            value={String(overdue.length)}
            label="Atrasadas"
            tone={overdue.length > 0 ? "danger" : undefined}
          />
          <Stat value={String(events.length)} label="Compromissos" />
          <Stat
            value={formatCurrency(toReceive)}
            label="A receber no mês"
            tone={toReceive > 0 ? "success" : undefined}
          />
        </div>

        {/* Detalhes em seções separadas */}
        <div className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/5">
          <Row icon={<CheckSquare size={12} />} title="Tarefas de hoje">
            {tasksToday.length === 0 ? (
              <p className="text-sm text-zinc-500">Nada com prazo para hoje.</p>
            ) : (
              <TaskList tasks={tasksToday} />
            )}
          </Row>

          {overdue.length > 0 && (
            <Row
              icon={<AlertTriangle size={12} />}
              title="Atrasadas"
              tone="danger"
            >
              <TaskList tasks={overdue} overdue />
            </Row>
          )}

          <Row icon={<CalendarClock size={12} />} title="Agenda de hoje">
            {events.length === 0 ? (
              <p className="text-sm text-zinc-500">Sem compromissos hoje.</p>
            ) : (
              <ul className="space-y-1.5">
                {events.map((e) => (
                  <li
                    key={e.id}
                    className="flex items-center gap-2.5 text-sm text-zinc-200"
                  >
                    <span className="w-11 shrink-0 text-xs font-medium text-zinc-400">
                      {e.all_day ? "dia" : formatTime(e.starts_at)}
                    </span>
                    <span className="h-6 w-px shrink-0 bg-accent/40" />
                    <span className="min-w-0 flex-1 truncate">{e.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </Row>

          <Row icon={<TrendingUp size={12} />} title="Recebimentos do mês">
            {receivables.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Nada previsto para este mês.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {receivables.map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="min-w-0 flex-1 truncate text-zinc-300">
                      <span className="text-zinc-500">
                        {formatDateBR(t.occurred_on)}
                      </span>{" "}
                      {t.description || "Recebimento"}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums text-success">
                      {formatCurrency(t.amount_cents, t.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Row>

          <Row icon={<Wallet size={12} />} title="Financeiro do mês">
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <span className="text-zinc-400">
                Receitas{" "}
                <span className="font-medium text-success">
                  {formatCurrency(finance.income)}
                </span>
              </span>
              <span className="text-zinc-400">
                Despesas{" "}
                <span className="font-medium text-danger">
                  {formatCurrency(finance.expense)}
                </span>
              </span>
              <span className="text-zinc-400">
                Resultado{" "}
                <span
                  className={cn(
                    "font-medium",
                    finance.balance >= 0 ? "text-zinc-100" : "text-danger",
                  )}
                >
                  {formatCurrency(finance.balance)}
                </span>
              </span>
            </div>
          </Row>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button className="btn-primary" onClick={onClose}>
          Entendi
        </button>
      </div>
    </Modal>
  );
}

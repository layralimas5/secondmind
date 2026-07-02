import { useMemo } from "react";
import { Landmark, TrendingUp, Clock, Receipt } from "lucide-react";
import type {
  Client,
  ClientCompany,
  Project,
  ProjectPayment,
} from "@secondmind/shared";
import { PageHeader, SectionCard, EmptyState, Spinner } from "@/components/ui";
import {
  useBusinessOverview,
  useAllPayments,
  useAllProjects,
  useAllCompanies,
} from "@/hooks/useProjects";
import { useClients } from "@/hooks/useClients";
import { formatCurrency, formatDateBR, todayISO } from "@/lib/format";

function Kpi({
  label,
  value,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  tone?: "default" | "success" | "warning";
}) {
  const color =
    tone === "success"
      ? "text-success"
      : tone === "warning"
        ? "text-warning"
        : "text-white";
  return (
    <SectionCard className="!p-5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-zinc-500">
          {label}
        </span>
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-accent">
          {icon}
        </span>
      </div>
      <p className={`text-2xl font-semibold tracking-tight ${color}`}>{value}</p>
    </SectionCard>
  );
}

interface ReceivableRow {
  id: string;
  label: string;
  date: string | null; // null = condicional (sem data)
  amount: number;
  scheduled: boolean;
}

function ReceivableItem({ row }: { row: ReceivableRow }) {
  const conditional = row.date == null;
  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm text-zinc-200">{row.label}</p>
        <p className="flex items-center gap-2 text-xs text-zinc-500">
          {conditional ? "Sem data · condicional" : formatDateBR(row.date!)}
          {row.scheduled && !conditional && (
            <span className="rounded bg-warning/15 px-1.5 py-0.5 text-warning">
              agendado
            </span>
          )}
          {conditional && (
            <span className="rounded bg-accent/10 px-1.5 py-0.5 text-accent">
              condicional
            </span>
          )}
        </p>
      </div>
      <span
        className={`shrink-0 text-sm font-medium ${
          row.scheduled ? "text-zinc-400" : "text-success"
        }`}
      >
        + {formatCurrency(row.amount)}
      </span>
    </div>
  );
}

export function WorkspaceFinanceiroPage() {
  const overview = useBusinessOverview();
  const payments = useAllPayments();
  const projects = useAllProjects();
  const clients = useClients();
  const companies = useAllCompanies();

  const { scheduled, received } = useMemo(() => {
    const today = todayISO();
    const projectById = new Map(
      (projects.data ?? []).map((p: Project) => [p.id, p]),
    );
    const clientById = new Map(
      (clients.data ?? []).map((c: Client) => [c.id, c]),
    );
    const companyById = new Map(
      (companies.data ?? []).map((c: ClientCompany) => [c.id, c]),
    );

    const label = (p: ProjectPayment): string => {
      const project = projectById.get(p.project_id);
      const clientName = p.client_id
        ? (clientById.get(p.client_id)?.name ?? "Cliente")
        : "Cliente";
      const companyName = project?.company_id
        ? companyById.get(project.company_id)?.name
        : null;
      const who = companyName ? `${clientName} (${companyName})` : clientName;
      const kind =
        p.note?.trim() ||
        (p.kind === "entrada" ? "Entrada" : `Parcela ${p.seq}`);
      return `${who} · ${project?.title ?? "Projeto"} · ${kind}`;
    };

    const rows: (ReceivableRow & { realized: boolean })[] = (
      payments.data ?? []
    ).map((p: ProjectPayment) => {
      const realized = p.paid || (p.due_on != null && p.due_on <= today);
      return {
        id: p.id,
        label: label(p),
        date: p.due_on,
        amount: p.amount_cents,
        scheduled: !realized,
        realized,
      };
    });

    // Condicionais (sem data) vão para o fim da lista de agendados.
    return {
      scheduled: rows
        .filter((r) => !r.realized)
        .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999")),
      received: rows
        .filter((r) => r.realized)
        .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")),
    };
  }, [payments.data, projects.data, clients.data, companies.data]);

  if (overview.isLoading) return <Spinner label="Carregando financeiro..." />;

  const o = overview.data ?? { received: 0, pending: 0, total: 0 };
  const loadingList = payments.isLoading || projects.isLoading;
  const isEmpty = scheduled.length === 0 && received.length === 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financeiro da empresa"
        subtitle="Faturamento de projetos e clientes."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi
          label="Faturado"
          value={formatCurrency(o.total)}
          icon={<Landmark size={17} />}
        />
        <Kpi
          label="Recebido"
          value={formatCurrency(o.received)}
          icon={<TrendingUp size={17} />}
          tone="success"
        />
        <Kpi
          label="A receber"
          value={formatCurrency(o.pending)}
          icon={<Clock size={17} />}
          tone="warning"
        />
      </div>

      <SectionCard title="Recebimentos e agendados">
        {loadingList ? (
          <Spinner />
        ) : isEmpty ? (
          <EmptyState
            icon={<Receipt size={26} />}
            title="Nenhum recebimento ainda"
            hint="Crie projetos com cobranças na ficha do cliente — eles aparecem aqui como recebidos ou agendados."
          />
        ) : (
          <div className="space-y-5">
            {scheduled.length > 0 && (
              <div>
                <p className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-warning">
                  <Clock size={12} /> Agendados · {scheduled.length}
                </p>
                <div className="flex flex-col divide-y divide-white/5">
                  {scheduled.map((r) => (
                    <ReceivableItem key={r.id} row={r} />
                  ))}
                </div>
              </div>
            )}
            {received.length > 0 && (
              <div>
                <p className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-success">
                  <TrendingUp size={12} /> Recebidos · {received.length}
                </p>
                <div className="flex flex-col divide-y divide-white/5">
                  {received.map((r) => (
                    <ReceivableItem key={r.id} row={r} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SectionCard>

      <p className="text-center text-xs text-zinc-600">
        Os recebimentos também somam no dashboard geral.
      </p>
    </div>
  );
}

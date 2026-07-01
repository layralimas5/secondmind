import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { useState } from "react";
import {
  ArrowLeft,
  Banknote,
  Check,
  CreditCard,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  PAYMENT_METHOD_LABELS,
  PROJECT_STATUS_LABELS,
  type ProjectPayment,
} from "@secondmind/shared";
import { SectionCard, EmptyState, Spinner } from "@/components/ui";
import {
  useProject,
  useClient,
  usePaymentsOfProject,
  useDeleteProject,
  useTogglePayment,
} from "@/hooks/useProjects";
import { ProjectEditModal } from "@/components/ProjectEditModal";
import { PaymentEditModal } from "@/components/PaymentEditModal";
import { formatCurrency, formatDateBR, todayISO } from "@/lib/format";
import { cn } from "@/lib/cn";

export function ProjectDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [editOpen, setEditOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<ProjectPayment | null>(
    null,
  );
  const project = useProject(id);
  const clientId = project.data?.client_id ?? "";
  const client = useClient(clientId);
  const payments = usePaymentsOfProject(id);
  const toggle = useTogglePayment(clientId);
  const remove = useDeleteProject(clientId);

  if (project.isLoading) return <Spinner label="Carregando projeto..." />;
  if (!project.data) {
    return (
      <div className="space-y-4">
        <Link to="/workspace/clientes" className="btn-ghost w-fit">
          <ArrowLeft size={16} /> Voltar
        </Link>
        <EmptyState title="Projeto não encontrado" />
      </div>
    );
  }

  const p = project.data;
  const clientName = client.data?.name ?? "Cliente";
  const list = payments.data ?? [];
  const t = todayISO();
  const isReceived = (pay: ProjectPayment) => pay.paid || pay.due_on <= t;
  const paid = list
    .filter(isReceived)
    .reduce((s, x) => s + x.amount_cents, 0);
  const pct =
    p.total_amount_cents > 0
      ? Math.round((paid / p.total_amount_cents) * 100)
      : 0;

  function onDelete() {
    if (window.confirm("Excluir este projeto e suas cobranças?")) {
      remove.mutate(id, { onSuccess: () => navigate(`/workspace/clientes/${clientId}`) });
    }
  }

  function paymentLabel(pay: ProjectPayment): string {
    if (p.payment_method === "credito") return "Valor total (cartão)";
    return pay.kind === "entrada" ? "Entrada" : `Parcela ${pay.seq}`;
  }

  return (
    <div className="space-y-6">
      <Link
        to={`/workspace/clientes/${clientId}`}
        className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-200"
      >
        <ArrowLeft size={16} /> {clientName}
      </Link>

      {/* Cabeçalho do projeto */}
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-white">{p.title}</h1>
              <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-zinc-400">
                {PROJECT_STATUS_LABELS[p.status]}
              </span>
              <span className="flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-0.5 text-xs text-accent">
                {p.payment_method === "credito" ? (
                  <CreditCard size={12} />
                ) : (
                  <Banknote size={12} />
                )}
                {PAYMENT_METHOD_LABELS[p.payment_method]}
                {p.payment_method === "credito" &&
                  p.installments > 1 &&
                  ` ${p.installments}x`}
              </span>
            </div>
            <p className="mt-1 text-sm text-zinc-500">
              Início {formatDateBR(p.started_on)}
              {p.payment_method === "credito" && p.installments > 1 && (
                <>
                  {" · "}Cliente paga {p.installments}x de{" "}
                  {formatCurrency(
                    Math.round(p.total_amount_cents / p.installments),
                  )}
                </>
              )}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button className="btn-ghost" onClick={() => setEditOpen(true)}>
              <Pencil size={15} /> Editar
            </button>
            <button
              onClick={onDelete}
              className="btn-ghost text-danger hover:bg-danger/10"
            >
              <Trash2 size={15} /> Excluir
            </button>
          </div>
        </div>

        {p.description && (
          <p className="mt-3 whitespace-pre-wrap text-sm text-zinc-400">
            {p.description}
          </p>
        )}

        {/* Progresso */}
        <div className="mt-5">
          <div className="mb-1.5 flex items-center justify-between text-sm">
            <span className="text-zinc-400">
              Recebido{" "}
              <span className="font-medium text-success">
                {formatCurrency(paid)}
              </span>{" "}
              de {formatCurrency(p.total_amount_cents)}
            </span>
            <span className="font-medium text-zinc-200">{pct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/5">
            <motion.div
              className="h-full rounded-full bg-accent"
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </div>
      </div>

      {/* Cobranças */}
      <SectionCard title="Cobranças">
        {payments.isLoading ? (
          <Spinner />
        ) : list.length === 0 ? (
          <EmptyState title="Sem cobranças cadastradas." />
        ) : (
          <div className="divide-y divide-white/5">
            {list.map((pay) => {
              const received = isReceived(pay);
              const future = !received;
              return (
                <div key={pay.id} className="flex items-center gap-3 py-3">
                  <button
                    onClick={() =>
                      toggle.mutate({
                        payment: pay,
                        clientName,
                        projectTitle: p.title,
                      })
                    }
                    disabled={toggle.isPending}
                    aria-label={
                      pay.paid ? "Reverter recebimento" : "Confirmar recebimento"
                    }
                    title={
                      future
                        ? "Confirmar recebimento antecipado"
                        : pay.paid
                          ? "Reverter para a data agendada"
                          : "Recebido (na data prevista)"
                    }
                    className={cn(
                      "grid h-6 w-6 shrink-0 place-items-center rounded-md border transition-colors",
                      received
                        ? "border-success bg-success/20 text-success"
                        : "border-white/15 text-transparent hover:border-accent",
                    )}
                  >
                    <Check size={14} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-zinc-200">{paymentLabel(pay)}</p>
                    <p className="text-[11px] text-zinc-500">
                      {pay.paid && pay.paid_on
                        ? `Recebido em ${formatDateBR(pay.paid_on)}`
                        : received
                          ? `Recebido · ${formatDateBR(pay.due_on)}`
                          : `Agendado · vence ${formatDateBR(pay.due_on)}`}
                    </p>
                  </div>
                  {future && (
                    <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[11px] text-warning">
                      agendado
                    </span>
                  )}
                  <span
                    className={cn(
                      "text-sm font-medium tabular-nums",
                      received ? "text-success" : "text-zinc-300",
                    )}
                  >
                    {formatCurrency(pay.amount_cents)}
                  </span>
                  <button
                    onClick={() => setEditingPayment(pay)}
                    aria-label="Editar cobrança"
                    className="shrink-0 rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-accent"
                  >
                    <Pencil size={15} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      <ProjectEditModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        project={p}
      />

      <PaymentEditModal
        open={!!editingPayment}
        onClose={() => setEditingPayment(null)}
        payment={editingPayment}
        clientId={clientId}
        label={editingPayment ? paymentLabel(editingPayment) : ""}
      />
    </div>
  );
}

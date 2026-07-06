import { useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Banknote,
  Building2,
  ChevronRight,
  CreditCard,
  FolderKanban,
  Mail,
  Pencil,
  Phone,
  Plus,
  X,
} from "lucide-react";
import {
  CLIENT_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PROJECT_STATUS_LABELS,
  BILLING_TYPE_LABELS,
  generateSchedule,
  monthlyDueDates,
  addMonthsISO,
  RECURRING_HORIZON_MONTHS,
  type BillingType,
  type PaymentMethod,
  type Project,
  type ProjectPayment,
} from "@secondmind/shared";
import { PageHeader, SectionCard, EmptyState, Spinner } from "@/components/ui";
import {
  useClient,
  useProjects,
  usePayments,
  useCreateProject,
  useClientCompanies,
  useCreateClientCompany,
  useDeleteClientCompany,
} from "@/hooks/useProjects";
import { ProjectEditModal } from "@/components/ProjectEditModal";
import { WorkspaceTaskList } from "@/components/WorkspaceTaskList";
import { useClientTasks } from "@/hooks/useTasks";
import {
  formatCurrency,
  parseReaisToCents,
  formatDateBR,
  todayISO,
} from "@/lib/format";
import { cn } from "@/lib/cn";

function ProjectCard({
  project,
  payments,
  companyName,
  onEdit,
}: {
  project: Project;
  payments: ProjectPayment[];
  companyName: string | null;
  onEdit: () => void;
}) {
  const t = todayISO();
  // Recebido = confirmado OU já venceu (caiu na data). Condicional (sem data) não conta.
  const realized = (p: ProjectPayment) =>
    p.paid || (p.due_on != null && p.due_on <= t);
  const paid = payments
    .filter(realized)
    .reduce((s, p) => s + p.amount_cents, 0);
  const total = project.total_amount_cents;
  const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
  const paidCount = payments.filter(realized).length;
  const isMonthly = project.billing_type === "monthly";
  const isNone = project.billing_type === "none";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Link
        to={`/workspace/projetos/${project.id}`}
        className="card group block p-5 transition-colors hover:border-white/15"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-medium text-zinc-100 group-hover:text-white">
                {project.title}
              </h3>
              <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-zinc-400">
                {PROJECT_STATUS_LABELS[project.status]}
              </span>
              {isMonthly ? (
                <span className="flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] text-accent">
                  <Banknote size={11} />
                  {formatCurrency(project.monthly_amount_cents)}/mês
                </span>
              ) : isNone ? (
                <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-zinc-400">
                  Sem cobrança
                </span>
              ) : (
                <span className="flex items-center gap-1 rounded-full bg-accent/10 px-2 py-0.5 text-[11px] text-accent">
                  {project.payment_method === "credito" ? (
                    <CreditCard size={11} />
                  ) : (
                    <Banknote size={11} />
                  )}
                  {PAYMENT_METHOD_LABELS[project.payment_method]}
                  {project.payment_method === "credito" &&
                    project.installments > 1 &&
                    ` ${project.installments}x`}
                </span>
              )}
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-zinc-500">
              {companyName && (
                <span className="flex items-center gap-1">
                  <Building2 size={11} /> {companyName}
                </span>
              )}
              <span>Início {formatDateBR(project.started_on)}</span>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onEdit();
              }}
              aria-label="Editar projeto"
              className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-white/5 hover:text-accent"
            >
              <Pencil size={14} />
            </button>
            <span className="flex items-center gap-0.5 text-xs text-zinc-500 group-hover:text-accent">
              Ver <ChevronRight size={14} />
            </span>
          </div>
        </div>

        {isNone ? (
          <p className="mt-4 border-t border-white/5 pt-2 text-xs text-zinc-500">
            Sem cobrança — já pago ou incluso em outro projeto.
          </p>
        ) : isMonthly ? (
          <>
            <div className="mt-4 text-xs text-zinc-500">
              Recebido{" "}
              <span className="font-medium text-success">
                {formatCurrency(paid)}
              </span>{" "}
              até agora
            </div>
            <p className="mt-3 border-t border-white/5 pt-2 text-xs text-zinc-500">
              {paidCount} mês(es) recebido(s) · {payments.length} agendado(s)
            </p>
          </>
        ) : (
          <>
            {/* Progresso */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-zinc-500">
                  Recebido{" "}
                  <span className="font-medium text-success">
                    {formatCurrency(paid)}
                  </span>{" "}
                  de {formatCurrency(total)}
                </span>
                <span className="font-medium text-zinc-300">{pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <p className="mt-3 border-t border-white/5 pt-2 text-xs text-zinc-500">
              {payments.length} cobrança{payments.length === 1 ? "" : "s"} ·{" "}
              {paidCount} recebida{paidCount === 1 ? "" : "s"}
            </p>
          </>
        )}
      </Link>
    </motion.div>
  );
}

interface ManualCharge {
  note: string;
  amount: string;
  conditional: boolean;
  due: string;
}

export function ClientDetailPage() {
  const { id = "" } = useParams();
  const client = useClient(id);
  const projects = useProjects(id);
  const payments = usePayments(id);
  const createProject = useCreateProject(id);
  const companies = useClientCompanies(id);
  const createCompany = useCreateClientCompany(id);
  const deleteCompany = useDeleteClientCompany(id);
  const tasks = useClientTasks(id);

  const [showForm, setShowForm] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [billingType, setBillingType] = useState<BillingType>("one_off");
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [title, setTitle] = useState("");
  const [total, setTotal] = useState("");
  // Mensalidade (billingType = monthly).
  const [monthly, setMonthly] = useState("");
  const [billingDay, setBillingDay] = useState("");
  const [durationMonths, setDurationMonths] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("debito");
  const [entrada, setEntrada] = useState("");
  const [entradaPct, setEntradaPct] = useState(false);
  const [installments, setInstallments] = useState("1");
  const [startOn, setStartOn] = useState(todayISO());
  const [companyId, setCompanyId] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [manualCharges, setManualCharges] = useState<ManualCharge[]>([
    { note: "", amount: "", conditional: false, due: todayISO() },
  ]);

  function setCharge(i: number, patch: Partial<ManualCharge>) {
    setManualCharges((prev) =>
      prev.map((c, idx) => (idx === i ? { ...c, ...patch } : c)),
    );
  }
  function addCharge() {
    setManualCharges((prev) => [
      ...prev,
      { note: "", amount: "", conditional: false, due: todayISO() },
    ]);
  }
  function removeCharge(i: number) {
    setManualCharges((prev) => prev.filter((_, idx) => idx !== i));
  }

  const companyNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const co of companies.data ?? []) map.set(co.id, co.name);
    return map;
  }, [companies.data]);

  async function onAddCompany(e: FormEvent) {
    e.preventDefault();
    const name = newCompany.trim();
    if (!name) return;
    await createCompany.mutateAsync(name);
    setNewCompany("");
  }

  const paymentsByProject = useMemo(() => {
    const map = new Map<string, ProjectPayment[]>();
    for (const p of payments.data ?? []) {
      const arr = map.get(p.project_id) ?? [];
      arr.push(p);
      map.set(p.project_id, arr);
    }
    return map;
  }, [payments.data]);

  // Entrada em centavos (aceita valor em R$ ou porcentagem do total).
  const entradaCents = useMemo(() => {
    const totalCents = parseReaisToCents(total);
    return entradaPct
      ? Math.round((totalCents * (Number(entrada.replace(",", ".")) || 0)) / 100)
      : parseReaisToCents(entrada);
  }, [entrada, entradaPct, total]);

  const manualTotal = useMemo(
    () =>
      manualCharges.reduce((s, c) => s + parseReaisToCents(c.amount), 0),
    [manualCharges],
  );

  // Pré-visualização (modo automático) das cobranças que você vai receber.
  const preview = useMemo(() => {
    if (mode !== "auto") return null;
    const totalCents = parseReaisToCents(total);
    if (totalCents <= 0) return null;
    return generateSchedule({
      method,
      totalCents,
      entradaCents: method === "credito" ? 0 : entradaCents,
      installments: Number(installments) || 0,
      startOn,
    });
  }, [mode, method, total, entradaCents, installments, startOn]);

  const monthlyCents = useMemo(() => parseReaisToCents(monthly), [monthly]);

  // Fim da recorrência: nº de meses a partir do início (vazio = indefinida).
  const recurrenceUntil = useMemo(() => {
    const n = Number(durationMonths);
    if (!durationMonths || !Number.isFinite(n) || n <= 0) return null;
    return addMonthsISO(startOn, Math.floor(n) - 1);
  }, [durationMonths, startOn]);

  // Pré-visualização das mensalidades geradas até o horizonte.
  const monthlyPreview = useMemo(() => {
    if (billingType !== "monthly" || monthlyCents <= 0) return null;
    return monthlyDueDates({
      startOn,
      billingDay: billingDay ? Number(billingDay) : null,
      until: recurrenceUntil,
      throughOn: addMonthsISO(todayISO(), RECURRING_HORIZON_MONTHS),
    });
  }, [billingType, monthlyCents, startOn, billingDay, recurrenceUntil]);

  function resetForm() {
    setBillingType("one_off");
    setMode("auto");
    setTitle("");
    setTotal("");
    setMethod("debito");
    setEntrada("");
    setEntradaPct(false);
    setInstallments("1");
    setMonthly("");
    setBillingDay("");
    setDurationMonths("");
    setStartOn(todayISO());
    setCompanyId("");
    setManualCharges([
      { note: "", amount: "", conditional: false, due: todayISO() },
    ]);
    setShowForm(false);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;

    if (billingType === "monthly") {
      if (monthlyCents <= 0) return;
      await createProject.mutateAsync({
        title: title.trim(),
        company_id: companyId || null,
        total_amount_cents: 0,
        payment_method: method,
        entrada_cents: 0,
        installments: 0,
        started_on: startOn,
        billing_type: "monthly",
        monthly_amount_cents: monthlyCents,
        billing_day: billingDay ? Number(billingDay) : null,
        recurrence_until: recurrenceUntil,
      });
      resetForm();
      return;
    }

    if (billingType === "none") {
      await createProject.mutateAsync({
        title: title.trim(),
        company_id: companyId || null,
        total_amount_cents: parseReaisToCents(total),
        payment_method: method,
        entrada_cents: 0,
        installments: 0,
        started_on: startOn,
        billing_type: "none",
        monthly_amount_cents: 0,
      });
      resetForm();
      return;
    }

    if (mode === "manual") {
      const charges = manualCharges
        .map((c, i) => ({
          kind: "parcela" as const,
          seq: i + 1,
          amount_cents: parseReaisToCents(c.amount),
          due_on: c.conditional ? null : c.due,
          note: c.note.trim() || null,
        }))
        .filter((c) => c.amount_cents > 0);
      if (charges.length === 0) return;
      const totalCents = charges.reduce((s, c) => s + c.amount_cents, 0);
      await createProject.mutateAsync({
        title: title.trim(),
        company_id: companyId || null,
        total_amount_cents: totalCents,
        payment_method: method,
        entrada_cents: 0,
        installments: 0,
        started_on: startOn,
        billing_type: "one_off",
        monthly_amount_cents: 0,
        charges,
      });
    } else {
      const totalCents = parseReaisToCents(total);
      if (totalCents <= 0) return;
      await createProject.mutateAsync({
        title: title.trim(),
        company_id: companyId || null,
        total_amount_cents: totalCents,
        payment_method: method,
        entrada_cents: method === "credito" ? 0 : entradaCents,
        installments: Number(installments) || 0,
        started_on: startOn,
        billing_type: "one_off",
        monthly_amount_cents: 0,
      });
    }
    resetForm();
  }

  if (client.isLoading) return <Spinner label="Carregando cliente..." />;
  if (!client.data) {
    return (
      <div className="space-y-4">
        <Link to="/workspace/clientes" className="btn-ghost w-fit">
          <ArrowLeft size={16} /> Voltar
        </Link>
        <EmptyState title="Cliente não encontrado" />
      </div>
    );
  }

  const c = client.data;

  return (
    <div className="space-y-6">
      <Link
        to="/workspace/clientes"
        className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-200"
      >
        <ArrowLeft size={16} /> Clientes
      </Link>

      {/* Cabeçalho do cliente */}
      <div className="card flex flex-wrap items-center gap-4 p-5">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent-soft text-xl font-semibold text-ink-950">
          {c.name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-white">{c.name}</h1>
            <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs text-zinc-400">
              {CLIENT_STATUS_LABELS[c.status]}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
            {c.company && (
              <span className="flex items-center gap-1">
                <Building2 size={12} /> {c.company}
              </span>
            )}
            {c.email && (
              <span className="flex items-center gap-1">
                <Mail size={12} /> {c.email}
              </span>
            )}
            {c.phone && (
              <span className="flex items-center gap-1">
                <Phone size={12} /> {c.phone}
              </span>
            )}
          </div>
        </div>
      </div>

      {c.notes && (
        <SectionCard title="Notas">
          <p className="whitespace-pre-wrap text-sm text-zinc-400">{c.notes}</p>
        </SectionCard>
      )}

      {/* Empresas do cliente */}
      <SectionCard title="Empresas">
        <p className="mb-3 text-xs text-zinc-500">
          Um cliente pode ter várias empresas. Vincule cada projeto à empresa
          correspondente.
        </p>
        {(companies.data ?? []).length > 0 && (
          <ul className="mb-3 flex flex-wrap gap-2">
            {(companies.data ?? []).map((co) => (
              <li
                key={co.id}
                className="group flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] py-1.5 pl-3 pr-1.5 text-sm text-zinc-200"
              >
                <Building2 size={13} className="text-zinc-500" />
                {co.name}
                <button
                  type="button"
                  onClick={() => deleteCompany.mutate(co.id)}
                  aria-label={`Remover ${co.name}`}
                  className="rounded p-0.5 text-zinc-600 transition hover:text-danger"
                >
                  <X size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={onAddCompany} className="flex items-center gap-2">
          <input
            className="input"
            placeholder="Adicionar empresa (ex.: Loja X, Filial Y)"
            value={newCompany}
            onChange={(e) => setNewCompany(e.target.value)}
          />
          <button
            type="submit"
            className="btn-ghost shrink-0 px-3"
            disabled={createCompany.isPending}
            aria-label="Adicionar empresa"
          >
            <Plus size={16} />
          </button>
        </form>
      </SectionCard>

      <PageHeader
        title="Projetos"
        subtitle="Serviços, valores e cobranças deste cliente."
        action={
          <button className="btn-primary" onClick={() => setShowForm((v) => !v)}>
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? "Cancelar" : "Novo projeto"}
          </button>
        }
      />

      {/* Form novo projeto */}
      <AnimatePresence initial={false}>
        {showForm && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <SectionCard title="Novo projeto">
              <form onSubmit={onSubmit} className="space-y-4">
                <div>
                  <label className="label" htmlFor="p-title">
                    Projeto *
                  </label>
                  <input
                    id="p-title"
                    className="input"
                    placeholder="Ex.: Site institucional"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                  />
                </div>
                {/* Empresa (opcional) */}
                <div>
                  <label className="label" htmlFor="p-company">
                    Empresa
                  </label>
                  <select
                    id="p-company"
                    className="input"
                    value={companyId}
                    onChange={(e) => setCompanyId(e.target.value)}
                  >
                    <option value="">Sem empresa específica</option>
                    {(companies.data ?? []).map((co) => (
                      <option key={co.id} value={co.id}>
                        {co.name}
                      </option>
                    ))}
                  </select>
                  {(companies.data ?? []).length === 0 && (
                    <p className="mt-1 text-[11px] text-zinc-600">
                      Adicione empresas na seção acima para vincular.
                    </p>
                  )}
                </div>
                {/* Tipo de cobrança */}
                <div>
                  <span className="label">Tipo de cobrança</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(["one_off", "monthly", "none"] as BillingType[]).map(
                      (b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setBillingType(b)}
                          className={cn(
                            "rounded-lg border px-2 py-2 text-center text-xs leading-tight transition-colors",
                            billingType === b
                              ? "border-accent/40 bg-accent/10 text-white"
                              : "border-white/10 text-zinc-400 hover:bg-white/5",
                          )}
                        >
                          {BILLING_TYPE_LABELS[b]}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                {billingType === "one_off" && (
                  <>
                {/* Forma de pagamento */}
                <div>
                  <span className="label">Forma de pagamento</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(["debito", "credito"] as PaymentMethod[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMethod(m)}
                        className={cn(
                          "flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm transition-colors",
                          method === m
                            ? "border-accent/40 bg-accent/10 text-white"
                            : "border-white/10 text-zinc-400 hover:bg-white/5",
                        )}
                      >
                        {m === "credito" ? (
                          <CreditCard size={15} />
                        ) : (
                          <Banknote size={15} />
                        )}
                        {PAYMENT_METHOD_LABELS[m]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Modo de cobrança */}
                <div>
                  <span className="label">Como cobrar</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { v: "auto", label: "Automático" },
                        { v: "manual", label: "Manual" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.v}
                        type="button"
                        onClick={() => setMode(m.v)}
                        className={cn(
                          "rounded-lg border px-3 py-2 text-sm transition-colors",
                          mode === m.v
                            ? "border-accent/40 bg-accent/10 text-white"
                            : "border-white/10 text-zinc-400 hover:bg-white/5",
                        )}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-600">
                    {mode === "auto"
                      ? "Entrada + parcelas geradas automaticamente."
                      : "Você monta cada cobrança: valor, data (opcional) e condição."}
                  </p>
                </div>

                {mode === "auto" ? (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <label className="label" htmlFor="p-total">
                          Valor total (R$) *
                        </label>
                        <input
                          id="p-total"
                          className="input"
                          inputMode="decimal"
                          placeholder="0,00"
                          value={total}
                          onChange={(e) => setTotal(e.target.value)}
                          required={mode === "auto"}
                        />
                      </div>

                      {method === "debito" && (
                        <div>
                          <div className="flex items-center justify-between">
                            <label className="label mb-0" htmlFor="p-entrada">
                              Entrada
                            </label>
                            <button
                              type="button"
                              onClick={() => setEntradaPct((v) => !v)}
                              className="text-[11px] text-accent hover:text-accent-soft"
                            >
                              {entradaPct ? "em %" : "em R$"}
                            </button>
                          </div>
                          <input
                            id="p-entrada"
                            className="input"
                            inputMode="decimal"
                            placeholder={entradaPct ? "Ex.: 50" : "0,00"}
                            value={entrada}
                            onChange={(e) => setEntrada(e.target.value)}
                          />
                          {entradaPct && entradaCents > 0 && (
                            <p className="mt-1 text-[11px] text-zinc-600">
                              = {formatCurrency(entradaCents)}
                            </p>
                          )}
                        </div>
                      )}

                      <div>
                        <label className="label" htmlFor="p-inst">
                          {method === "credito"
                            ? "Parcelas no cartão (cliente)"
                            : "Nº de parcelas"}
                        </label>
                        <input
                          id="p-inst"
                          type="number"
                          min={method === "credito" ? 1 : 0}
                          max={120}
                          className="input"
                          value={installments}
                          onChange={(e) => setInstallments(e.target.value)}
                        />
                      </div>
                    </div>

                    {method === "credito" && (
                      <p className="flex items-center gap-1.5 text-xs text-accent">
                        <CreditCard size={13} />
                        Você recebe o valor total de uma vez — o parcelamento é
                        só do cliente.
                      </p>
                    )}

                    {preview && preview.length > 0 && (
                      <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
                        <p className="mb-2 text-xs font-medium text-zinc-400">
                          Cobranças geradas ({preview.length})
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {preview.map((s) => (
                            <span
                              key={`${s.kind}-${s.seq}`}
                              className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-zinc-300"
                            >
                              {s.kind === "entrada" ? "Entrada" : `P${s.seq}`}{" "}
                              <span className="text-zinc-500">·</span>{" "}
                              {formatCurrency(s.amount_cents)}{" "}
                              <span className="text-zinc-600">
                                ({formatDateBR(s.due_on)})
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="space-y-2">
                    <span className="label">Cobranças</span>
                    {manualCharges.map((c, i) => (
                      <div
                        key={i}
                        className="space-y-2 rounded-xl border border-white/5 bg-white/[0.02] p-3"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            className="input"
                            placeholder="Descrição / condição (ex.: 50% à vista)"
                            value={c.note}
                            onChange={(e) =>
                              setCharge(i, { note: e.target.value })
                            }
                          />
                          {manualCharges.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeCharge(i)}
                              className="btn-ghost shrink-0 px-2"
                              aria-label="Remover cobrança"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            className="input"
                            inputMode="decimal"
                            placeholder="Valor R$"
                            value={c.amount}
                            onChange={(e) =>
                              setCharge(i, { amount: e.target.value })
                            }
                          />
                          <input
                            type="date"
                            className="input"
                            value={c.due}
                            disabled={c.conditional}
                            onChange={(e) =>
                              setCharge(i, { due: e.target.value })
                            }
                          />
                        </div>
                        <label className="flex w-fit items-center gap-2 text-xs text-zinc-400">
                          <input
                            type="checkbox"
                            className="h-3.5 w-3.5 accent-accent"
                            checked={c.conditional}
                            onChange={(e) =>
                              setCharge(i, { conditional: e.target.checked })
                            }
                          />
                          Condicional (sem data — ex.: "até sair a obra")
                        </label>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={addCharge}
                      className="btn-ghost w-full justify-center"
                    >
                      <Plus size={15} /> Adicionar cobrança
                    </button>
                    {manualTotal > 0 && (
                      <p className="text-xs text-zinc-500">
                        Total das cobranças: {formatCurrency(manualTotal)}
                      </p>
                    )}
                  </div>
                )}

                  </>
                )}

                {billingType === "monthly" && (
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div>
                        <label className="label" htmlFor="p-monthly">
                          Valor mensal (R$) *
                        </label>
                        <input
                          id="p-monthly"
                          className="input"
                          inputMode="decimal"
                          placeholder="0,00"
                          value={monthly}
                          onChange={(e) => setMonthly(e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="p-billing-day">
                          Dia de cobrança
                        </label>
                        <input
                          id="p-billing-day"
                          type="number"
                          min={1}
                          max={31}
                          className="input"
                          placeholder="dia do início"
                          value={billingDay}
                          onChange={(e) => setBillingDay(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="p-duration">
                          Duração (meses)
                        </label>
                        <input
                          id="p-duration"
                          type="number"
                          min={1}
                          max={120}
                          className="input"
                          placeholder="vazio = sem fim"
                          value={durationMonths}
                          onChange={(e) => setDurationMonths(e.target.value)}
                        />
                      </div>
                    </div>
                    <p className="flex items-center gap-1.5 text-xs text-accent">
                      <Banknote size={13} />
                      {durationMonths
                        ? `Mensalidade por ${durationMonths} mês(es).`
                        : "Mensalidade sem fim — o sistema renova os recebíveis automaticamente."}
                    </p>
                    {monthlyPreview && monthlyPreview.length > 0 && (
                      <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
                        <p className="mb-2 text-xs font-medium text-zinc-400">
                          Próximos recebimentos de {formatCurrency(monthlyCents)}
                          /mês — {monthlyPreview.length} agendado(s)
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {monthlyPreview.slice(0, 6).map((due) => (
                            <span
                              key={due}
                              className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-zinc-300"
                            >
                              {formatDateBR(due)}
                            </span>
                          ))}
                          {monthlyPreview.length > 6 && (
                            <span className="rounded-lg px-2.5 py-1 text-xs text-zinc-500">
                              +{monthlyPreview.length - 6}
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {billingType === "none" && (
                  <div className="space-y-4">
                    <p className="text-xs text-zinc-400">
                      Este projeto não gera cobrança (já pago ou incluso em
                      outro). Ele aparece normalmente na ficha e no CRM.
                    </p>
                    <div>
                      <label className="label" htmlFor="p-value-info">
                        Valor (opcional, só para registro)
                      </label>
                      <input
                        id="p-value-info"
                        className="input"
                        inputMode="decimal"
                        placeholder="0,00"
                        value={total}
                        onChange={(e) => setTotal(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {/* Data de início (registro do projeto) */}
                <div>
                  <label className="label" htmlFor="p-start">
                    {billingType === "monthly" ? "Início do contrato" : "Data de início"}
                  </label>
                  <input
                    id="p-start"
                    type="date"
                    className="input"
                    value={startOn}
                    onChange={(e) => setStartOn(e.target.value)}
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={createProject.isPending}
                  >
                    {createProject.isPending ? "Criando..." : "Criar projeto"}
                  </button>
                  {createProject.isError && (
                    <span className="text-sm text-danger">
                      {(createProject.error as Error).message}
                    </span>
                  )}
                </div>
              </form>
            </SectionCard>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lista de projetos */}
      {projects.isLoading ? (
        <Spinner label="Carregando projetos..." />
      ) : (projects.data ?? []).length === 0 ? (
        <SectionCard>
          <EmptyState
            icon={<FolderKanban size={26} />}
            title="Nenhum projeto ainda"
            hint="Crie o primeiro projeto e gere a entrada + parcelas automaticamente."
          />
        </SectionCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(projects.data ?? []).map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              payments={paymentsByProject.get(p.id) ?? []}
              companyName={
                p.company_id ? (companyNameById.get(p.company_id) ?? null) : null
              }
              onEdit={() => setEditingProject(p)}
            />
          ))}
        </div>
      )}

      {/* Tarefas do cliente (todas — com ou sem projeto). Criadas na aba Tarefas. */}
      <SectionCard
        title="Tarefas"
        action={
          (tasks.data ?? []).length > 0 ? (
            <span className="text-sm text-zinc-500">
              {(tasks.data ?? []).filter((t) => t.status !== "done").length}{" "}
              pendente(s)
            </span>
          ) : undefined
        }
      >
        {tasks.isLoading ? (
          <Spinner />
        ) : (
          <WorkspaceTaskList
            tasks={tasks.data ?? []}
            emptyHint={`Na aba Tarefas, escolha ${c.name} no campo Cliente ao criar ou editar uma tarefa.`}
          />
        )}
      </SectionCard>

      <ProjectEditModal
        open={!!editingProject}
        onClose={() => setEditingProject(null)}
        project={editingProject}
      />
    </div>
  );
}

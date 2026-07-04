import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  generateSchedule,
  monthlyDueDates,
  addMonthsISO,
  RECURRING_HORIZON_MONTHS,
  type BillingType,
  type ChargeDraft,
  type Client,
  type ClientCompany,
  type CreateProjectInput,
  type PaymentKind,
  type Project,
  type ProjectPayment,
  type ProjectStatus,
  type UpdateProjectInput,
} from "@secondmind/shared";
import { supabase } from "@/lib/supabase";
import { todayISO } from "@/lib/format";

function today(): string {
  return todayISO();
}

async function currentUserId(): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Sessão expirada.");
  return user.id;
}

export function useClient(id: string) {
  return useQuery({
    queryKey: ["client", id],
    queryFn: async (): Promise<Client | null> => {
      const { data, error } = await supabase
        .from("clients")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Client | null;
    },
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: ["project", id],
    queryFn: async (): Promise<Project | null> => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Project | null;
    },
  });
}

export function usePaymentsOfProject(projectId: string) {
  return useQuery({
    queryKey: ["payments", "project", projectId],
    queryFn: async (): Promise<ProjectPayment[]> => {
      const { data, error } = await supabase
        .from("project_payments")
        .select("*")
        .eq("project_id", projectId)
        .order("seq", { ascending: true });
      if (error) throw error;
      return data as ProjectPayment[];
    },
  });
}

export function useProjects(clientId: string) {
  return useQuery({
    queryKey: ["projects", clientId],
    queryFn: async (): Promise<Project[]> => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Project[];
    },
  });
}

/** Todos os projetos do usuário (usado no CRM do workspace). */
export function useAllProjects() {
  return useQuery({
    queryKey: ["projects", "all"],
    queryFn: async (): Promise<Project[]> => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Project[];
    },
  });
}

/** Todas as cobranças do usuário (progresso no CRM e recebimentos). */
export function useAllPayments() {
  return useQuery({
    queryKey: ["payments", "all"],
    queryFn: async (): Promise<ProjectPayment[]> => {
      const { data, error } = await supabase
        .from("project_payments")
        .select("*")
        .order("due_on", { ascending: true });
      if (error) throw error;
      return data as ProjectPayment[];
    },
  });
}

/** Empresas de um cliente. */
export function useClientCompanies(clientId: string) {
  return useQuery({
    queryKey: ["companies", clientId],
    enabled: Boolean(clientId),
    queryFn: async (): Promise<ClientCompany[]> => {
      const { data, error } = await supabase
        .from("client_companies")
        .select("*")
        .eq("client_id", clientId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as ClientCompany[];
    },
  });
}

/** Todas as empresas (para resolver o nome no CRM/financeiro). */
export function useAllCompanies() {
  return useQuery({
    queryKey: ["companies", "all"],
    queryFn: async (): Promise<ClientCompany[]> => {
      const { data, error } = await supabase
        .from("client_companies")
        .select("*");
      if (error) throw error;
      return data as ClientCompany[];
    },
  });
}

export function useCreateClientCompany(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string): Promise<ClientCompany> => {
      const userId = await currentUserId();
      const { data, error } = await supabase
        .from("client_companies")
        .insert({ user_id: userId, client_id: clientId, name: name.trim() })
        .select()
        .single();
      if (error) throw error;
      return data as ClientCompany;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["companies"] }),
  });
}

export function useDeleteClientCompany(_clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string): Promise<void> => {
      const { error } = await supabase
        .from("client_companies")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["companies"] }),
  });
}

export function usePayments(clientId: string) {
  return useQuery({
    queryKey: ["payments", clientId],
    queryFn: async (): Promise<ProjectPayment[]> => {
      const { data, error } = await supabase
        .from("project_payments")
        .select("*")
        .eq("client_id", clientId)
        .order("seq", { ascending: true });
      if (error) throw error;
      return data as ProjectPayment[];
    },
  });
}

export function useCreateProject(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: CreateProjectInput): Promise<Project> => {
      const userId = await currentUserId();

      // Mensalidade não tem "total" fixo — o valor que importa é o mensal.
      const projectTotal =
        input.billing_type === "monthly" ? 0 : input.total_amount_cents;

      const { data: project, error } = await supabase
        .from("projects")
        .insert({
          user_id: userId,
          client_id: clientId,
          company_id: input.company_id ?? null,
          title: input.title,
          description: input.description ?? null,
          total_amount_cents: projectTotal,
          payment_method: input.payment_method,
          installments: input.installments,
          started_on: input.started_on,
          billing_type: input.billing_type,
          monthly_amount_cents: input.monthly_amount_cents,
          billing_day: input.billing_day ?? null,
          recurrence_until: input.recurrence_until ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      const proj = project as Project;

      // Nome da empresa (se vinculada) para enriquecer a descrição.
      let companyName: string | null = null;
      if (input.company_id) {
        const { data: company } = await supabase
          .from("client_companies")
          .select("name")
          .eq("id", input.company_id)
          .maybeSingle();
        companyName = (company as { name?: string } | null)?.name ?? null;
      }

      // Monta as cobranças conforme o tipo:
      //  - none    → nenhuma (projeto sem cobrança / já pago)
      //  - monthly → uma por mês até o horizonte (o serviço renova depois)
      //  - one_off → cobranças manuais ou entrada + parcelas automáticas
      type Charge = {
        kind: "entrada" | "parcela";
        seq: number;
        amount_cents: number;
        due_on: string | null;
        note?: string | null;
      };
      let schedule: Charge[];
      if (input.billing_type === "none") {
        schedule = [];
      } else if (input.billing_type === "monthly") {
        const through = addMonthsISO(today(), RECURRING_HORIZON_MONTHS);
        schedule = monthlyDueDates({
          startOn: input.started_on,
          billingDay: input.billing_day ?? null,
          until: input.recurrence_until ?? null,
          throughOn: through,
        }).map((due, i) => ({
          kind: "parcela" as const,
          seq: i + 1,
          amount_cents: input.monthly_amount_cents,
          due_on: due,
          note: "Mensalidade",
        }));
      } else if (input.charges && input.charges.length > 0) {
        schedule = input.charges;
      } else {
        schedule = generateSchedule({
          method: input.payment_method,
          totalCents: input.total_amount_cents,
          entradaCents: input.entrada_cents,
          installments: input.installments,
          startOn: input.started_on,
        });
      }

      if (schedule.length > 0) {
        const rows = schedule.map((s) => ({
          user_id: userId,
          project_id: proj.id,
          client_id: clientId,
          kind: s.kind,
          seq: s.seq,
          amount_cents: s.amount_cents,
          due_on: s.due_on,
          note: s.note ?? null,
        }));
        const { data: payRows, error: payErr } = await supabase
          .from("project_payments")
          .insert(rows)
          .select();
        if (payErr) throw payErr;

        const { data: client } = await supabase
          .from("clients")
          .select("name")
          .eq("id", clientId)
          .maybeSingle();
        const clientName =
          (client as { name?: string } | null)?.name ?? "Cliente";
        const who = companyName ? `${clientName} (${companyName})` : clientName;

        // Cobrança COM data vira um recebível agendado: uma transação (receita,
        // escopo empresa) datada no vencimento. Cobrança CONDICIONAL (sem data)
        // não gera lançamento agora — só quando for marcada como recebida.
        for (const p of payRows as ProjectPayment[]) {
          if (!p.due_on) continue;
          const label =
            p.note?.trim() ||
            (input.payment_method === "credito"
              ? "Valor total (cartão)"
              : p.kind === "entrada"
                ? "Entrada"
                : `Parcela ${p.seq}`);
          const { data: tx, error: txErr } = await supabase
            .from("transactions")
            .insert({
              user_id: userId,
              kind: "income",
              scope: "business",
              amount_cents: p.amount_cents,
              occurred_on: p.due_on,
              description: `${who} · ${input.title} · ${label}`,
              client_id: clientId,
              project_id: proj.id,
            })
            .select("id")
            .single();
          if (txErr) throw txErr;
          await supabase
            .from("project_payments")
            .update({ transaction_id: (tx as { id: string }).id })
            .eq("id", p.id);
        }
      }
      return proj;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["business-overview"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: UpdateProjectInput;
    }): Promise<Project> => {
      const { data, error } = await supabase
        .from("projects")
        .update(patch)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as Project;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["project"] });
    },
  });
}

/** Cliente (+ empresa) para a descrição dos recebíveis. */
async function projectWho(project: Project): Promise<string> {
  let clientName = "Cliente";
  if (project.client_id) {
    const { data } = await supabase
      .from("clients")
      .select("name")
      .eq("id", project.client_id)
      .maybeSingle();
    clientName = (data as { name?: string } | null)?.name ?? clientName;
  }
  let companyName: string | null = null;
  if (project.company_id) {
    const { data } = await supabase
      .from("client_companies")
      .select("name")
      .eq("id", project.company_id)
      .maybeSingle();
    companyName = (data as { name?: string } | null)?.name ?? null;
  }
  return companyName ? `${clientName} (${companyName})` : clientName;
}

/** Remove recebíveis FUTUROS e ainda NÃO pagos (preserva histórico/recebidos). */
async function deleteFutureUnpaid(
  projectId: string,
  fromDay: string,
): Promise<void> {
  const { data } = await supabase
    .from("project_payments")
    .select("id,transaction_id")
    .eq("project_id", projectId)
    .eq("paid", false)
    .gt("due_on", fromDay);
  const rows = (data ?? []) as { id: string; transaction_id: string | null }[];
  const txIds = rows.map((r) => r.transaction_id).filter(Boolean) as string[];
  if (txIds.length) await supabase.from("transactions").delete().in("id", txIds);
  const ids = rows.map((r) => r.id);
  if (ids.length)
    await supabase.from("project_payments").delete().in("id", ids);
}

interface BillingPatch {
  title: string;
  status: ProjectStatus;
  started_on: string;
  description: string | null;
  billing_type: BillingType;
  monthly_amount_cents: number;
  billing_day: number | null;
  recurrence_until: string | null;
  total_amount_cents: number;
}

/**
 * Edita um projeto incluindo a configuração de cobrança e reconcilia os
 * recebíveis a partir de hoje (sem apagar/recriar a ficha):
 *  - monthly → refaz os meses futuros não pagos com o novo valor/dia/fim.
 *  - none    → remove os recebíveis futuros não pagos.
 *  - one_off → mantém as cobranças existentes (edite-as no detalhe do projeto).
 * Histórico e valores já recebidos nunca são alterados.
 */
export function useUpdateProjectBilling() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      project,
      patch,
    }: {
      project: Project;
      patch: BillingPatch;
    }): Promise<void> => {
      const userId = await currentUserId();
      const t = today();

      const { error } = await supabase
        .from("projects")
        .update({
          title: patch.title,
          status: patch.status,
          started_on: patch.started_on,
          description: patch.description,
          billing_type: patch.billing_type,
          monthly_amount_cents: patch.monthly_amount_cents,
          billing_day: patch.billing_day,
          recurrence_until: patch.recurrence_until,
          total_amount_cents:
            patch.billing_type === "monthly" ? 0 : patch.total_amount_cents,
        })
        .eq("id", project.id);
      if (error) throw error;

      if (patch.billing_type === "none") {
        await deleteFutureUnpaid(project.id, t);
        return;
      }
      if (patch.billing_type !== "monthly") return; // one_off: mantém como está

      // Mensalidade: refaz os meses futuros não pagos com os novos termos.
      await deleteFutureUnpaid(project.id, t);
      if (patch.monthly_amount_cents <= 0) return;

      const dates = monthlyDueDates({
        startOn: patch.started_on,
        billingDay: patch.billing_day,
        until: patch.recurrence_until,
        throughOn: addMonthsISO(t, RECURRING_HORIZON_MONTHS),
        fromAfter: t, // só a partir de amanhã
      });
      if (dates.length === 0) return;

      // Não duplica meses que porventura já existam (ex.: pré-pagos).
      const { data: existing } = await supabase
        .from("project_payments")
        .select("due_on,seq")
        .eq("project_id", project.id);
      const existingDates = new Set(
        (existing ?? [])
          .map((r) => (r as { due_on: string | null }).due_on)
          .filter(Boolean),
      );
      let seq = 0;
      for (const r of (existing ?? []) as { seq: number }[])
        if (r.seq > seq) seq = r.seq;

      const who = await projectWho(project);
      for (const due of dates) {
        if (existingDates.has(due)) continue;
        seq += 1;
        const { data: pay, error: payErr } = await supabase
          .from("project_payments")
          .insert({
            user_id: userId,
            project_id: project.id,
            client_id: project.client_id,
            kind: "parcela",
            seq,
            amount_cents: patch.monthly_amount_cents,
            due_on: due,
            note: "Mensalidade",
          })
          .select("id")
          .single();
        if (payErr) throw payErr;

        const { data: tx, error: txErr } = await supabase
          .from("transactions")
          .insert({
            user_id: userId,
            kind: "income",
            scope: "business",
            amount_cents: patch.monthly_amount_cents,
            occurred_on: due,
            description: `${who} · ${patch.title} · Mensalidade`,
            client_id: project.client_id,
            project_id: project.id,
          })
          .select("id")
          .single();
        if (txErr) throw txErr;

        await supabase
          .from("project_payments")
          .update({ transaction_id: (tx as { id: string }).id })
          .eq("id", (pay as { id: string }).id);
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["project"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["business-overview"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useDeleteProject(_clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string): Promise<void> => {
      // Remove também os recebíveis agendados (transações) do projeto.
      await supabase.from("transactions").delete().eq("project_id", projectId);
      const { error } = await supabase
        .from("projects")
        .delete()
        .eq("id", projectId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["business-overview"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

const invalidatePayments = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["payments"] });
  qc.invalidateQueries({ queryKey: ["business-overview"] });
  qc.invalidateQueries({ queryKey: ["transactions"] });
};

function chargeLabel(kind: string, seq: number, note?: string | null): string {
  return note?.trim() || (kind === "entrada" ? "Entrada" : `Parcela ${seq}`);
}

/**
 * Edita uma cobrança por completo: nome/observação, tipo (entrada/parcela),
 * valor, vencimento (ou condicional) e status de recebimento — mantendo o
 * lançamento do financeiro em sincronia (descrição, valor, data e existência).
 * O recebível existe quando há data OU já foi recebido; sua data é a do
 * recebimento (se pago) ou o vencimento.
 */
export function useUpdatePayment(_clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      payment,
      amount_cents,
      due_on,
      note,
      kind,
      paid,
      paid_on,
      clientName,
      projectTitle,
    }: {
      payment: ProjectPayment;
      amount_cents: number;
      due_on: string | null;
      note: string | null;
      kind: PaymentKind;
      paid: boolean;
      paid_on: string | null;
      clientName: string;
      projectTitle: string;
    }): Promise<void> => {
      const userId = await currentUserId();
      const paidOn = paid ? paid_on || payment.paid_on || today() : null;

      // 1) Atualiza a cobrança.
      const { error } = await supabase
        .from("project_payments")
        .update({ kind, amount_cents, due_on, note, paid, paid_on: paidOn })
        .eq("id", payment.id);
      if (error) throw error;

      // 2) Reconcilia o lançamento vinculado.
      const description = `${clientName} · ${projectTitle} · ${chargeLabel(kind, payment.seq, note)}`;
      const shouldExist = paid || due_on != null;

      if (shouldExist) {
        const occurredOn = (paid ? paidOn : due_on) as string;
        if (payment.transaction_id) {
          await supabase
            .from("transactions")
            .update({ amount_cents, occurred_on: occurredOn, description })
            .eq("id", payment.transaction_id);
        } else {
          const { data: tx } = await supabase
            .from("transactions")
            .insert({
              user_id: userId,
              kind: "income",
              scope: "business",
              amount_cents,
              occurred_on: occurredOn,
              description,
              client_id: payment.client_id,
              project_id: payment.project_id,
            })
            .select("id")
            .single();
          if (tx)
            await supabase
              .from("project_payments")
              .update({ transaction_id: (tx as { id: string }).id })
              .eq("id", payment.id);
        }
      } else if (payment.transaction_id) {
        // Virou condicional e não recebida → remove o recebível agendado.
        await supabase
          .from("transactions")
          .delete()
          .eq("id", payment.transaction_id);
        await supabase
          .from("project_payments")
          .update({ transaction_id: null })
          .eq("id", payment.id);
      }
    },
    onSuccess: () => invalidatePayments(qc),
  });
}

/** Adiciona uma cobrança a um projeto existente (com ou sem data). */
export function useAddPayment(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      projectId,
      projectTitle,
      clientName,
      charge,
    }: {
      projectId: string;
      projectTitle: string;
      clientName: string;
      charge: ChargeDraft;
    }): Promise<void> => {
      const userId = await currentUserId();
      const { data: pay, error } = await supabase
        .from("project_payments")
        .insert({
          user_id: userId,
          project_id: projectId,
          client_id: clientId,
          kind: charge.kind,
          seq: charge.seq,
          amount_cents: charge.amount_cents,
          due_on: charge.due_on,
          note: charge.note ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      const p = pay as ProjectPayment;

      if (p.due_on) {
        const { data: tx } = await supabase
          .from("transactions")
          .insert({
            user_id: userId,
            kind: "income",
            scope: "business",
            amount_cents: p.amount_cents,
            occurred_on: p.due_on,
            description: `${clientName} · ${projectTitle} · ${chargeLabel(p.kind, p.seq, p.note)}`,
            client_id: clientId,
            project_id: projectId,
          })
          .select("id")
          .single();
        if (tx) {
          await supabase
            .from("project_payments")
            .update({ transaction_id: (tx as { id: string }).id })
            .eq("id", p.id);
        }
      }
    },
    onSuccess: () => invalidatePayments(qc),
  });
}

/** Remove uma cobrança (e o lançamento vinculado, se houver). */
export function useDeletePayment(_clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payment: ProjectPayment): Promise<void> => {
      if (payment.transaction_id) {
        await supabase
          .from("transactions")
          .delete()
          .eq("id", payment.transaction_id);
      }
      const { error } = await supabase
        .from("project_payments")
        .delete()
        .eq("id", payment.id);
      if (error) throw error;
    },
    onSuccess: () => invalidatePayments(qc),
  });
}

export function useBusinessOverview() {
  return useQuery({
    queryKey: ["business-overview"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_payments")
        .select("amount_cents, paid, due_on");
      if (error) throw error;
      const t = todayISO();
      let received = 0;
      let pending = 0;
      for (const p of data as {
        amount_cents: number;
        paid: boolean;
        due_on: string;
      }[]) {
        // Recebido = confirmado OU já venceu (caiu na data). A receber = futuro.
        if (p.paid || p.due_on <= t) received += p.amount_cents;
        else pending += p.amount_cents;
      }
      return { received, pending, total: received + pending };
    },
  });
}

/**
 * Confirma/reverte o recebimento de uma cobrança.
 * A transação (recebível) já existe datada no vencimento.
 * Confirmar → adianta a data do recebimento para HOJE (recebido antes do previsto).
 * Reverter  → volta a transação para a data agendada (due_on).
 */
export function useTogglePayment(clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      payment,
      clientName,
      projectTitle,
    }: {
      payment: ProjectPayment;
      clientName: string;
      projectTitle: string;
    }): Promise<void> => {
      const userId = await currentUserId();

      if (!payment.paid) {
        // Confirmar recebimento hoje.
        if (payment.transaction_id) {
          await supabase
            .from("transactions")
            .update({ occurred_on: today() })
            .eq("id", payment.transaction_id);
          const { error } = await supabase
            .from("project_payments")
            .update({ paid: true, paid_on: today() })
            .eq("id", payment.id);
          if (error) throw error;
        } else {
          // Sem recebível ainda (cobrança condicional/antiga) — cria agora.
          const label =
            payment.note?.trim() ||
            (payment.kind === "entrada" ? "Entrada" : `Parcela ${payment.seq}`);
          const { data: tx, error: txErr } = await supabase
            .from("transactions")
            .insert({
              user_id: userId,
              kind: "income",
              scope: "business",
              amount_cents: payment.amount_cents,
              occurred_on: today(),
              description: `${clientName} · ${projectTitle} · ${label}`,
              client_id: clientId,
              project_id: payment.project_id,
            })
            .select("id")
            .single();
          if (txErr) throw txErr;
          const { error } = await supabase
            .from("project_payments")
            .update({
              paid: true,
              paid_on: today(),
              transaction_id: (tx as { id: string }).id,
            })
            .eq("id", payment.id);
          if (error) throw error;
        }
      } else if (payment.transaction_id && payment.due_on) {
        // Com data: a transação volta para o vencimento agendado.
        await supabase
          .from("transactions")
          .update({ occurred_on: payment.due_on })
          .eq("id", payment.transaction_id);
        const { error } = await supabase
          .from("project_payments")
          .update({ paid: false, paid_on: null })
          .eq("id", payment.id);
        if (error) throw error;
      } else {
        // Condicional (sem data): remove o lançamento criado ao confirmar.
        if (payment.transaction_id) {
          await supabase
            .from("transactions")
            .delete()
            .eq("id", payment.transaction_id);
        }
        const { error } = await supabase
          .from("project_payments")
          .update({ paid: false, paid_on: null, transaction_id: null })
          .eq("id", payment.id);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["business-overview"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

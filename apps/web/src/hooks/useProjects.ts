import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  generateSchedule,
  type ChargeDraft,
  type Client,
  type ClientCompany,
  type CreateProjectInput,
  type Project,
  type ProjectPayment,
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

      const { data: project, error } = await supabase
        .from("projects")
        .insert({
          user_id: userId,
          client_id: clientId,
          company_id: input.company_id ?? null,
          title: input.title,
          description: input.description ?? null,
          total_amount_cents: input.total_amount_cents,
          payment_method: input.payment_method,
          installments: input.installments,
          started_on: input.started_on,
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

      // Modo manual: usa as cobranças informadas. Senão, gera automaticamente.
      const schedule: Array<{
        kind: "entrada" | "parcela";
        seq: number;
        amount_cents: number;
        due_on: string | null;
        note?: string | null;
      }> =
        input.charges && input.charges.length > 0
          ? input.charges
          : generateSchedule({
              method: input.payment_method,
              totalCents: input.total_amount_cents,
              entradaCents: input.entrada_cents,
              installments: input.installments,
              startOn: input.started_on,
            });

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
 * Edita uma cobrança (valor, vencimento opcional e condição) mantendo o
 * lançamento vinculado em sincronia. Cobrança sem data vira condicional:
 * o recebível só existe quando ela é marcada como recebida.
 */
export function useUpdatePayment(_clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      payment,
      amount_cents,
      due_on,
      note,
      clientName,
      projectTitle,
    }: {
      payment: ProjectPayment;
      amount_cents: number;
      due_on: string | null;
      note: string | null;
      clientName: string;
      projectTitle: string;
    }): Promise<void> => {
      const userId = await currentUserId();
      const { error } = await supabase
        .from("project_payments")
        .update({ amount_cents, due_on, note })
        .eq("id", payment.id);
      if (error) throw error;

      // Já recebido: não mexe na data do recebimento, só no valor.
      if (payment.paid) {
        if (payment.transaction_id) {
          await supabase
            .from("transactions")
            .update({ amount_cents })
            .eq("id", payment.transaction_id);
        }
        return;
      }

      // Ainda não recebido:
      if (payment.transaction_id && due_on) {
        // Continua datada → atualiza valor e vencimento do recebível.
        await supabase
          .from("transactions")
          .update({ amount_cents, occurred_on: due_on })
          .eq("id", payment.transaction_id);
      } else if (payment.transaction_id && !due_on) {
        // Virou condicional → remove o recebível agendado.
        await supabase
          .from("transactions")
          .delete()
          .eq("id", payment.transaction_id);
        await supabase
          .from("project_payments")
          .update({ transaction_id: null })
          .eq("id", payment.id);
      } else if (!payment.transaction_id && due_on) {
        // Ganhou data → cria o recebível agendado.
        const { data: tx } = await supabase
          .from("transactions")
          .insert({
            user_id: userId,
            kind: "income",
            scope: "business",
            amount_cents,
            occurred_on: due_on,
            description: `${clientName} · ${projectTitle} · ${chargeLabel(payment.kind, payment.seq, note)}`,
            client_id: payment.client_id,
            project_id: payment.project_id,
          })
          .select("id")
          .single();
        if (tx) {
          await supabase
            .from("project_payments")
            .update({ transaction_id: (tx as { id: string }).id })
            .eq("id", payment.id);
        }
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

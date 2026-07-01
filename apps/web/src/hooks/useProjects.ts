import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  generateSchedule,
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

      const schedule = generateSchedule({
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

        // Cada cobrança vira um RECEBÍVEL AGENDADO: uma transação (receita,
        // escopo empresa) datada no vencimento. Aparece como "agendado" e
        // conta sozinha no financeiro/dashboard quando a data chega.
        for (const p of payRows as ProjectPayment[]) {
          const label =
            input.payment_method === "credito"
              ? "Valor total (cartão)"
              : p.kind === "entrada"
                ? "Entrada"
                : `Parcela ${p.seq}`;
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

/**
 * Edita uma cobrança (valor e/ou vencimento) e mantém o lançamento
 * vinculado em sincronia — evita divergência entre cobrança e financeiro.
 */
export function useUpdatePayment(_clientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      payment,
      amount_cents,
      due_on,
    }: {
      payment: ProjectPayment;
      amount_cents: number;
      due_on: string;
    }): Promise<void> => {
      const { error } = await supabase
        .from("project_payments")
        .update({ amount_cents, due_on })
        .eq("id", payment.id);
      if (error) throw error;

      // Sincroniza o recebível (lançamento) quando existir.
      if (payment.transaction_id) {
        const txPatch: { amount_cents: number; occurred_on?: string } = {
          amount_cents,
        };
        // Se ainda não foi confirmado, o lançamento acompanha o vencimento.
        if (!payment.paid) txPatch.occurred_on = due_on;
        const { error: txError } = await supabase
          .from("transactions")
          .update(txPatch)
          .eq("id", payment.transaction_id);
        if (txError) throw txError;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["payments"] });
      qc.invalidateQueries({ queryKey: ["business-overview"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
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
          // Compat.: cobrança antiga sem recebível — cria a transação agora.
          const label =
            payment.kind === "entrada" ? "Entrada" : `Parcela ${payment.seq}`;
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
      } else {
        // Reverter: a transação volta para a data agendada (continua no sistema).
        if (payment.transaction_id) {
          await supabase
            .from("transactions")
            .update({ occurred_on: payment.due_on })
            .eq("id", payment.transaction_id);
        }
        const { error } = await supabase
          .from("project_payments")
          .update({ paid: false, paid_on: null })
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

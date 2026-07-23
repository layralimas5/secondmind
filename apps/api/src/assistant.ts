import type OpenAI from "openai";
import { ai, CHAT_MODEL, BRIEFING_MODEL } from "./ai.js";
import { supabaseAdmin } from "./supabase.js";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface TaskProposal {
  title: string;
  description?: string | null;
  priority?: "low" | "medium" | "high" | "urgent";
  due_date?: string | null; // YYYY-MM-DD
}

export interface AssistantResult {
  reply: string;
  proposals: TaskProposal[];
}

function localDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function brl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

// ── Coleta um panorama compacto dos dados do usuário ───────────
export async function buildOverview(userId: string): Promise<string> {
  const now = new Date();
  const today = localDate(now);
  const in7 = localDate(new Date(now.getTime() + 7 * 86400000));
  const monthStart = `${today.slice(0, 7)}-01`;

  const [tasksRes, eventsRes, txRes, clientsRes] = await Promise.all([
    supabaseAdmin
      .from("tasks")
      .select("title,status,priority,due_date,category")
      .eq("user_id", userId)
      .neq("status", "done")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(50),
    supabaseAdmin
      .from("calendar_events")
      .select("title,location,starts_at,all_day")
      .eq("user_id", userId)
      .gte("starts_at", `${today}T00:00:00`)
      .lte("starts_at", `${in7}T23:59:59`)
      .order("starts_at", { ascending: true })
      .limit(30),
    supabaseAdmin
      .from("transactions")
      .select("kind,amount_cents,occurred_on,description,scope,paid_at,savings")
      .eq("user_id", userId)
      .gte("occurred_on", monthStart)
      .order("occurred_on", { ascending: true })
      .limit(300),
    supabaseAdmin
      .from("clients")
      .select("name,company,status")
      .eq("user_id", userId)
      .limit(100),
  ]);

  const tasks = tasksRes.data ?? [];
  const dueToday = tasks.filter(
    (t) => t.due_date && localDate(new Date(t.due_date)) === today,
  );
  const overdue = tasks.filter(
    (t) => t.due_date && localDate(new Date(t.due_date)) < today,
  );

  const events = eventsRes.data ?? [];
  const eventsToday = events.filter(
    (e) => localDate(new Date(e.starts_at)) === today,
  );

  const txs = txRes.data ?? [];
  let income = 0;
  let expense = 0;
  let toPay = 0;
  let saved = 0;
  for (const t of txs) {
    if (t.savings) {
      // Cofrinho: não é receita nem despesa — é dinheiro que muda de bolso e
      // sai do saldo. Sinal invertido: income = depósito, expense = retirada.
      if (t.occurred_on <= today) {
        saved += t.kind === "income" ? t.amount_cents : -t.amount_cents;
      }
    } else if (t.kind === "income") {
      if (t.occurred_on <= today) income += t.amount_cents; // recebida
    } else if (t.paid_at) {
      expense += t.amount_cents; // despesa só conta depois de paga
    } else {
      toPay += t.amount_cents; // a pagar (vencida ou a vencer)
    }
  }
  // Pendências: despesas ainda não pagas e receitas futuras a receber.
  const upcoming = txs
    .filter((t) =>
      t.savings
        ? false
        : t.kind === "expense"
          ? !t.paid_at
          : t.occurred_on > today,
    )
    .slice(0, 8)
    .map(
      (t) =>
        `${t.occurred_on}: ${t.kind === "income" ? "+" : "-"}${brl(t.amount_cents)} ${t.description ?? ""}${t.kind === "expense" ? " (a pagar)" : ""}`.trim(),
    );

  const clients = clientsRes.data ?? [];

  const lines: string[] = [];
  lines.push(`Data de hoje: ${today}.`);
  lines.push(
    `Tarefas pendentes: ${tasks.length} (para hoje: ${dueToday.length}, atrasadas: ${overdue.length}).`,
  );
  if (tasks.length > 0) {
    lines.push(
      "Lista de pendentes: " +
        tasks
          .slice(0, 25)
          .map(
            (t) =>
              `- ${t.title} [${t.priority}${t.due_date ? `, vence ${localDate(new Date(t.due_date))}` : ""}${t.category ? `, ${t.category}` : ""}]`,
          )
          .join("\n"),
    );
  }
  lines.push(
    `Compromissos hoje: ${eventsToday.length}; nos próximos 7 dias: ${events.length}.`,
  );
  if (events.length > 0) {
    lines.push(
      "Agenda (7 dias): " +
        events
          .slice(0, 15)
          .map(
            (e) =>
              `- ${e.all_day ? "dia inteiro" : new Date(e.starts_at).toLocaleString("pt-BR")}: ${e.title}${e.location ? ` (${e.location})` : ""}`,
          )
          .join("\n"),
    );
  }
  lines.push(
    `Financeiro do mês: receitas ${brl(income)}, despesas pagas ${brl(expense)}, guardado no cofrinho ${brl(saved)}, saldo ${brl(income - expense - saved)}, a pagar ${brl(toPay)}.` +
      " O que foi guardado no cofrinho já saiu do saldo (não é despesa, é dinheiro reservado).",
  );
  if (upcoming.length > 0) {
    lines.push("Lançamentos agendados (futuros):\n" + upcoming.join("\n"));
  }
  lines.push(
    `Clientes: ${clients.length}.` +
      (clients.length > 0
        ? " " +
          clients
            .slice(0, 20)
            .map((c) => `${c.name}${c.company ? ` (${c.company})` : ""}`)
            .join(", ")
        : ""),
  );
  return lines.join("\n");
}

const REPORT_SYSTEM = `Você é o SecondMind, o assistente pessoal da Layra.
Com base APENAS nos dados do dia fornecidos, escreva uma saudação curta e calorosa de 2 a 3 frases, resumindo o que é mais importante hoje (tarefas para hoje, atrasadas, compromissos e recebimentos previstos).
Regras:
- Português do Brasil, tom direto e acolhedor.
- TEXTO CORRIDO. NÃO use listas, títulos, markdown, asteriscos nem emojis.
- Não repita todos os itens — dê a visão geral e destaque 1 ou 2 pontos.
- Nunca invente dados. Se o dia estiver tranquilo, diga isso de forma leve.`;

/**
 * Saudação/relatório curto do dia (topo da notificação inicial). As seções
 * detalhadas são montadas no app a partir dos dados; aqui é só a voz da
 * assistente. Se a IA não estiver configurada ou falhar, usa um texto padrão.
 */
export async function buildDailyReport(userId: string): Promise<string> {
  const fallback = "Aqui está o seu dia. Dê uma olhada no que está previsto.";
  if (!ai) return fallback;
  try {
    const overview = await buildOverview(userId);
    const res = await ai.chat.completions.create({
      model: BRIEFING_MODEL,
      max_tokens: 200,
      temperature: 0.5,
      messages: [
        { role: "system", content: REPORT_SYSTEM },
        {
          role: "user",
          content: `Dados de hoje:\n${overview}\n\nEscreva a saudação do dia.`,
        },
      ],
    });
    return res.choices[0]?.message?.content?.trim() || fallback;
  } catch {
    return fallback;
  }
}

async function searchTasks(userId: string, query: string): Promise<string> {
  const { data } = await supabaseAdmin
    .from("tasks")
    .select("title,description,status,priority,due_date")
    .eq("user_id", userId)
    .ilike("title", `%${query}%`)
    .limit(20);
  if (!data || data.length === 0) return "Nenhuma tarefa encontrada.";
  return data
    .map(
      (t) =>
        `- ${t.title} [${t.status}, ${t.priority}${t.due_date ? `, vence ${localDate(new Date(t.due_date))}` : ""}]${t.description ? ` — ${t.description}` : ""}`,
    )
    .join("\n");
}

const TOOLS: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "get_overview",
      description:
        "Retorna um panorama atual do usuário: tarefas pendentes (hoje/atrasadas), agenda dos próximos 7 dias, resumo financeiro do mês, lançamentos agendados e clientes. Use no início para ter contexto.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "search_tasks",
      description: "Busca tarefas por texto no título.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Texto a buscar no título." },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "notify_me",
      description:
        "Envia AGORA uma notificação na tela do computador da Layra (toast do Windows), mesmo que ela esteja em outra janela/aba. Use quando ela pedir para ser avisada/lembrada de algo imediatamente, ou quando você identificar algo urgente que mereça um alerta na tela. Para lembretes com data/prazo, prefira propose_task.",
      parameters: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "Título curto do alerta (aparece em destaque).",
          },
          body: {
            type: "string",
            description: "Mensagem do alerta (opcional).",
          },
          url: {
            type: "string",
            description:
              "Rota interna para abrir ao clicar, ex.: /tarefas, /agenda (opcional).",
          },
        },
        required: ["title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_task",
      description:
        "Propõe criar uma nova tarefa. NÃO cria de fato — a proposta é mostrada ao usuário para confirmar na interface. Use quando o usuário pedir para criar/agendar algo ou quando fizer sentido sugerir.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "Título da tarefa." },
          description: { type: "string", description: "Detalhes (opcional)." },
          priority: {
            type: "string",
            enum: ["low", "medium", "high", "urgent"],
            description: "Prioridade (opcional).",
          },
          due_date: {
            type: "string",
            description: "Prazo em YYYY-MM-DD (opcional).",
          },
        },
        required: ["title"],
      },
    },
  },
];

const TONE_LINE: Record<string, string> = {
  calorosa: "Use um tom caloroso, acolhedor e próximo.",
  direta: "Use um tom direto e objetivo, sem rodeios.",
  formal: "Use um tom profissional e formal.",
};

/** Monta o system prompt com as configurações da assistente do usuário. */
async function buildSystemPrompt(userId: string): Promise<string> {
  const { data } = await supabaseAdmin
    .from("profiles")
    .select(
      "display_name,full_name,assistant_name,assistant_tone,assistant_instructions",
    )
    .eq("id", userId)
    .maybeSingle();

  const p = (data ?? {}) as {
    display_name?: string | null;
    full_name?: string | null;
    assistant_name?: string | null;
    assistant_tone?: string | null;
    assistant_instructions?: string | null;
  };

  const userName =
    p.display_name?.trim() ||
    p.full_name?.trim()?.split(/\s+/)[0] ||
    "a pessoa usuária";
  const name = p.assistant_name?.trim() || "SecondMind";
  const tone = TONE_LINE[p.assistant_tone ?? "calorosa"] ?? TONE_LINE.calorosa;
  const instructions = p.assistant_instructions?.trim();

  let prompt = `Você é ${name}, o assistente pessoal de ${userName} dentro do app dela.
Você tem acesso, via ferramentas, aos dados reais dela: tarefas, agenda, financeiro e clientes.

Diretrizes:
- Fale em português do Brasil. ${tone}
- Sempre que a pergunta depender do estado atual dela (tarefas, agenda, finanças, clientes), chame get_overview ANTES de responder.
- Baseie-se APENAS nos dados retornados pelas ferramentas. Nunca invente tarefas, valores ou compromissos. Se não houver dado, diga que não encontrou.
- Seja proativa: se notar tarefas atrasadas, pagamentos chegando ou conflitos de agenda, aponte com gentileza.
- Quando ${userName} pedir para ser avisada/lembrada de algo agora (ou algo urgente aparecer), use notify_me para mandar um alerta na tela do PC dela. notify_me dispara imediatamente; para lembretes com data futura, prefira propose_task.
- Para criar tarefas, use propose_task — isso NÃO cria nada sozinho, apenas propõe para ${userName} confirmar. Nunca afirme que criou algo; diga que deixou a proposta para ela confirmar.
- Responda de forma concisa, sem preâmbulos. Use listas curtas quando ajudar.`;

  if (instructions) {
    prompt += `\n\nInstruções personalizadas de ${userName} (siga com prioridade):\n${instructions}`;
  }
  return prompt;
}

async function runTool(
  userId: string,
  name: string,
  input: Record<string, unknown>,
  proposals: TaskProposal[],
): Promise<string> {
  if (name === "get_overview") return buildOverview(userId);
  if (name === "search_tasks")
    return searchTasks(userId, String(input.query ?? ""));
  if (name === "notify_me") {
    const title = String(input.title ?? "").trim();
    if (!title) return "Erro: título vazio.";
    const body = input.body ? String(input.body).trim() : null;
    const url = input.url ? String(input.url).trim() : null;
    const { error } = await supabaseAdmin.from("notifications").insert({
      user_id: userId,
      kind: "assistant",
      title,
      body,
      url,
      dedupe_key: `assistant:${Date.now()}:${Math.round(Math.random() * 1e6)}`,
    });
    if (error) return `Falha ao enviar a notificação: ${error.message}`;
    return "Notificação enviada para a tela da Layra.";
  }
  if (name === "propose_task") {
    const title = String(input.title ?? "").trim();
    if (!title) return "Erro: título vazio.";
    proposals.push({
      title,
      description: input.description ? String(input.description) : null,
      priority: input.priority as TaskProposal["priority"],
      due_date: input.due_date ? String(input.due_date) : null,
    });
    return "Proposta registrada. Peça à Layra para confirmar na interface (um cartão de confirmação aparece na conversa).";
  }
  return `Ferramenta desconhecida: ${name}`;
}

/** Roda o assistente com o histórico e devolve resposta + propostas. */
export async function runAssistant(
  userId: string,
  history: ChatTurn[],
): Promise<AssistantResult> {
  if (!ai) throw new Error("Assistente não configurado.");

  const systemPrompt = await buildSystemPrompt(userId);
  const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
    ...history.map((h) => ({ role: h.role, content: h.content })),
  ];
  const proposals: TaskProposal[] = [];

  for (let i = 0; i < 6; i++) {
    const res = await ai.chat.completions.create({
      model: CHAT_MODEL,
      max_tokens: 1024,
      temperature: 0.3,
      tools: TOOLS,
      tool_choice: "auto",
      messages,
    });

    const msg = res.choices[0]?.message;
    if (!msg) break;

    if (msg.tool_calls && msg.tool_calls.length > 0) {
      messages.push({
        role: "assistant",
        content: msg.content ?? "",
        tool_calls: msg.tool_calls,
      });
      for (const call of msg.tool_calls) {
        if (call.type !== "function") continue;
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}");
        } catch {
          /* argumentos inválidos → objeto vazio */
        }
        const text = await runTool(userId, call.function.name, args, proposals);
        messages.push({ role: "tool", tool_call_id: call.id, content: text });
      }
      continue;
    }

    return { reply: (msg.content ?? "").trim() || "(sem resposta)", proposals };
  }

  return {
    reply: "Não consegui concluir o raciocínio a tempo. Pode tentar de novo?",
    proposals,
  };
}

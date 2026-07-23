import { env } from "./env";
import { supabase } from "./supabase";

/**
 * fetch com uma nova tentativa em falha de transporte ("Failed to fetch").
 * Esse erro (TypeError) costuma ser um socket keep-alive já expirado pelo
 * servidor sendo reusado — a requisição nem chega ao backend. Refazer pega
 * uma conexão nova. Não repete em erros de resposta HTTP (4xx/5xx), que são
 * intencionais e viriam com corpo.
 */
async function fetchWithRetry(
  url: string,
  init: RequestInit,
): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (err) {
    if (err instanceof TypeError) return fetch(url, init);
    throw err;
  }
}

/** Fetch para a API Node, anexando o JWT do Supabase automaticamente. */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers = new Headers(init.headers);
  // Só declara JSON quando há corpo — senão o Fastify recusa "JSON vazio"
  // em requisições sem body (DELETE, POST de sync, etc.).
  if (init.body != null) headers.set("Content-Type", "application/json");
  if (session?.access_token) {
    headers.set("Authorization", `Bearer ${session.access_token}`);
  }

  const res = await fetchWithRetry(`${env.VITE_API_URL}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let message = `Erro ${res.status}`;
    try {
      const body = await res.json();
      message = body?.error?.message ?? message;
    } catch {
      /* resposta sem corpo JSON */
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Task } from "@secondmind/shared";
import { useAuth } from "@/auth/AuthProvider";
import { todayISO, formatFullDate } from "@/lib/format";

export interface AppNotification {
  id: string;
  title: string;
  body?: string;
  createdAt: string;
  read: boolean;
  kind: "daily" | "overdue" | "info";
}

interface NotificationsValue {
  items: AppNotification[];
  unread: number;
  markAllRead: () => void;
  clearAll: () => void;
}

const Ctx = createContext<NotificationsValue | null>(null);

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  return `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
}

function msToNextMidnight(): number {
  const now = new Date();
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    5, // 00:00:05 para garantir que já virou o dia
  );
  return next.getTime() - now.getTime();
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [items, setItems] = useState<AppNotification[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const itemsKey = user ? `secondmind:notifications:${user.id}` : null;
  const lastKey = user ? `secondmind:lastRollover:${user.id}` : null;

  // Carrega notificações persistidas ao logar.
  useEffect(() => {
    if (!itemsKey) {
      setItems([]);
      return;
    }
    try {
      const raw = localStorage.getItem(itemsKey);
      setItems(raw ? (JSON.parse(raw) as AppNotification[]) : []);
    } catch {
      setItems([]);
    }
  }, [itemsKey]);

  // Persiste a cada mudança.
  useEffect(() => {
    if (!itemsKey) return;
    localStorage.setItem(itemsKey, JSON.stringify(items.slice(0, 50)));
  }, [items, itemsKey]);

  const push = useCallback((n: Omit<AppNotification, "id" | "createdAt" | "read">) => {
    setItems((prev) => [
      { ...n, id: newId(), createdAt: new Date().toISOString(), read: false },
      ...prev,
    ].slice(0, 50));
  }, []);

  // Virada do dia: recarrega todo o dashboard e gera a notificação diária.
  const rollover = useCallback(() => {
    qc.invalidateQueries();
    const tasks = (qc.getQueryData<Task[]>(["tasks"]) ?? []).filter(Boolean);
    const today = todayISO();
    const overdue = tasks.filter(
      (t) =>
        t.status !== "done" &&
        t.due_date != null &&
        new Date(t.due_date).toISOString().slice(0, 10) < today,
    ).length;

    push({
      kind: "daily",
      title: `Novo dia · ${formatFullDate()}`,
      body:
        overdue > 0
          ? `Você tem ${overdue} tarefa${overdue > 1 ? "s" : ""} atrasada${
              overdue > 1 ? "s" : ""
            }. Confira sua rotina e a agenda de hoje.`
          : "Dashboard atualizado. Confira sua rotina e a agenda de hoje.",
    });
  }, [qc, push]);

  // Agenda a virada do dia + dispara se o dia já mudou desde a última sessão.
  useEffect(() => {
    if (!lastKey) return;

    const last = localStorage.getItem(lastKey);
    const today = todayISO();
    if (last !== today) {
      // Só dispara se já havia uma sessão anterior (evita notificar no 1º login).
      if (last) rollover();
      localStorage.setItem(lastKey, today);
    }

    function schedule() {
      timer.current = setTimeout(() => {
        rollover();
        if (lastKey) localStorage.setItem(lastKey, todayISO());
        schedule();
      }, msToNextMidnight());
    }
    schedule();

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [lastKey, rollover]);

  const markAllRead = useCallback(
    () => setItems((prev) => prev.map((n) => ({ ...n, read: true }))),
    [],
  );
  const clearAll = useCallback(() => setItems([]), []);

  const unread = items.filter((n) => !n.read).length;

  return (
    <Ctx.Provider value={{ items, unread, markAllRead, clearAll }}>
      {children}
    </Ctx.Provider>
  );
}

export function useNotifications(): NotificationsValue {
  const ctx = useContext(Ctx);
  if (!ctx)
    throw new Error("useNotifications precisa de <NotificationsProvider>.");
  return ctx;
}

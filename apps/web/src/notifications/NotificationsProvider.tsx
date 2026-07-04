import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Notification as AppNotification } from "@secondmind/shared";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/lib/supabase";

type DesktopPermission = NotificationPermission | "unsupported";

interface NotificationsValue {
  items: AppNotification[];
  unread: number;
  markAllRead: () => void;
  clearAll: () => void;
  /** Estado da permissão de notificações do sistema (toast do Windows). */
  desktopPermission: DesktopPermission;
  /** Pede permissão ao navegador para exibir toasts na tela. */
  enableDesktop: () => Promise<void>;
}

const Ctx = createContext<NotificationsValue | null>(null);
const KEY = ["notifications"] as const;
const NIL_UUID = "00000000-0000-0000-0000-000000000000";

const supportsDesktop =
  typeof window !== "undefined" && "Notification" in window;

/**
 * Notificações vêm do backend (motor sempre-ligado) via tabela `notifications`.
 * O sino reflete esses avisos e, com permissão concedida, cada aviso novo vira
 * um toast do sistema (Web Notifications API) — aparece mesmo com o navegador
 * em segundo plano / em outra janela.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [desktopPermission, setDesktopPermission] = useState<DesktopPermission>(
    supportsDesktop ? Notification.permission : "unsupported",
  );

  const list = useQuery({
    queryKey: KEY,
    enabled: Boolean(user),
    queryFn: async (): Promise<AppNotification[]> => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as AppNotification[];
    },
    refetchInterval: 30_000,
  });

  const items = list.data ?? [];
  const unread = items.filter((n) => !n.read).length;

  const enableDesktop = useCallback(async () => {
    if (!supportsDesktop) return;
    try {
      const result = await Notification.requestPermission();
      setDesktopPermission(result);
    } catch {
      /* usuário/ambiente bloqueou o prompt */
    }
  }, []);

  // Dispara o toast do sistema para cada notificação nova ainda não vista.
  const seenRef = useRef<Set<string>>(new Set());
  const initedRef = useRef(false);
  const data = list.data;

  useEffect(() => {
    if (!data) return;

    // Primeira carga: marca tudo como visto (não dispara toast do backlog).
    if (!initedRef.current) {
      for (const n of data) seenRef.current.add(n.id);
      initedRef.current = true;
      return;
    }

    if (desktopPermission !== "granted") return;

    const fresh = data.filter((n) => !seenRef.current.has(n.id) && !n.read);
    for (const n of fresh) seenRef.current.add(n.id);

    // Do mais antigo ao mais novo, para o toast recente terminar por cima.
    for (const n of [...fresh].reverse()) {
      try {
        const toast = new Notification(n.title, {
          body: n.body ?? undefined,
          tag: n.id,
        });
        toast.onclick = () => {
          window.focus();
          if (n.url) window.location.assign(n.url);
          toast.close();
        };
      } catch {
        continue;
      }
      // Evita que o servidor (node-notifier) dispare o mesmo toast em duplicado.
      void supabase
        .from("notifications")
        .update({ delivered: true })
        .eq("id", n.id);
    }
  }, [data, desktopPermission]);

  const markAllRead = useCallback(() => {
    void supabase
      .from("notifications")
      .update({ read: true })
      .eq("read", false)
      .then(() => qc.invalidateQueries({ queryKey: KEY }));
  }, [qc]);

  const clearAll = useCallback(() => {
    void supabase
      .from("notifications")
      .delete()
      .neq("id", NIL_UUID)
      .then(() => qc.invalidateQueries({ queryKey: KEY }));
  }, [qc]);

  return (
    <Ctx.Provider
      value={{
        items,
        unread,
        markAllRead,
        clearAll,
        desktopPermission,
        enableDesktop,
      }}
    >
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

import {
  createContext,
  useCallback,
  useContext,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Notification } from "@secondmind/shared";
import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/lib/supabase";

interface NotificationsValue {
  items: Notification[];
  unread: number;
  markAllRead: () => void;
  clearAll: () => void;
}

const Ctx = createContext<NotificationsValue | null>(null);
const KEY = ["notifications"] as const;
const NIL_UUID = "00000000-0000-0000-0000-000000000000";

/**
 * Notificações vêm do backend (motor sempre-ligado) via tabela `notifications`.
 * O sino reflete esses avisos; o toast nativo do Windows é disparado pela API.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const qc = useQueryClient();

  const list = useQuery({
    queryKey: KEY,
    enabled: Boolean(user),
    queryFn: async (): Promise<Notification[]> => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data as Notification[];
    },
    refetchInterval: 30_000,
  });

  const items = list.data ?? [];
  const unread = items.filter((n) => !n.read).length;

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

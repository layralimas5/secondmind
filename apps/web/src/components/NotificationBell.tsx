import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellRing, Check, MonitorSmartphone, Trash2 } from "lucide-react";
import { useNotifications } from "@/notifications/NotificationsProvider";
import { formatDayLabel, formatTime } from "@/lib/format";

export function NotificationBell() {
  const {
    items,
    unread,
    markAllRead,
    clearAll,
    desktopPermission,
    enableDesktop,
  } = useNotifications();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    // Ao abrir, marca como lidas após um instante.
    const t = setTimeout(markAllRead, 1200);
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, markAllRead]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Notificações"
        aria-haspopup="menu"
        aria-expanded={open}
        className="relative grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/5 text-zinc-300 transition-colors hover:bg-white/10"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-ink-950">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="card absolute right-0 z-50 mt-2 w-80 origin-top-right overflow-hidden !bg-ink-900 p-0 !backdrop-blur-none"
          >
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <span className="text-sm font-medium text-zinc-100">
                Notificações
              </span>
              {items.length > 0 && (
                <button
                  onClick={clearAll}
                  className="flex items-center gap-1 text-xs text-zinc-500 hover:text-danger"
                >
                  <Trash2 size={12} /> Limpar
                </button>
              )}
            </div>

            {desktopPermission === "default" && (
              <button
                onClick={enableDesktop}
                className="flex w-full items-center gap-2 border-b border-white/5 bg-accent/[0.06] px-4 py-2.5 text-left text-xs text-accent transition hover:bg-accent/10"
              >
                <BellRing size={14} className="shrink-0" />
                <span>
                  Ativar avisos na tela do PC — receba alertas mesmo em outra
                  janela.
                </span>
              </button>
            )}
            {desktopPermission === "denied" && (
              <div className="flex items-start gap-2 border-b border-white/5 px-4 py-2.5 text-[11px] text-zinc-400">
                <MonitorSmartphone size={13} className="mt-0.5 shrink-0" />
                <span>
                  Avisos na tela bloqueados. Clique no{" "}
                  <span className="text-zinc-200">cadeado 🔒</span> (ou no ícone
                  ao lado do endereço) → <span className="text-zinc-200">
                    Notificações
                  </span>{" "}
                  → <span className="text-zinc-200">Permitir</span> e recarregue
                  a página.
                </span>
              </div>
            )}

            <div className="max-h-96 overflow-y-auto">
              {items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
                  <Bell size={24} className="text-zinc-600" />
                  <p className="text-sm text-zinc-500">Nenhuma notificação</p>
                  <p className="max-w-[14rem] text-xs text-zinc-600">
                    À meia-noite o dashboard é atualizado e você é avisada aqui.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-white/5">
                  {items.map((n) => (
                    <li
                      key={n.id}
                      className="flex gap-3 px-4 py-3 transition-colors hover:bg-white/[0.02]"
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          n.read ? "bg-transparent" : "bg-accent"
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-zinc-100">
                          {n.title}
                        </p>
                        {n.body && (
                          <p className="mt-0.5 text-xs text-zinc-400">{n.body}</p>
                        )}
                        <p className="mt-1 text-[11px] text-zinc-600">
                          {formatDayLabel(n.created_at)} · {formatTime(n.created_at)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {items.some((n) => !n.read) && (
              <button
                onClick={markAllRead}
                className="flex w-full items-center justify-center gap-1.5 border-t border-white/5 py-2.5 text-xs text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
              >
                <Check size={13} /> Marcar todas como lidas
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { preferredName } from "@secondmind/shared";
import { Sidebar } from "./Sidebar";
import { ProfileMenu } from "./ProfileMenu";
import { NotificationBell } from "./NotificationBell";
import { FloatingAssistant } from "./FloatingAssistant";
// HourlyReminder desativado temporariamente — retomar a configuração depois.
// import { HourlyReminder } from "./HourlyReminder";
import { useProfile } from "@/hooks/useProfile";
import { formatFullDate, greeting } from "@/lib/format";

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: profile } = useProfile();
  const name = preferredName(profile);

  return (
    <div className="flex min-h-screen">
      {/* Sidebar fixa (desktop) */}
      <aside className="hidden w-64 shrink-0 border-r border-white/5 bg-ink-900/60 lg:block">
        <div className="sticky top-0 h-screen">
          <Sidebar />
        </div>
      </aside>

      {/* Drawer mobile */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/60 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-white/5 bg-ink-900 lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 38 }}
            >
              <button
                className="btn-ghost absolute right-3 top-3 h-9 w-9 !p-0"
                onClick={() => setMobileOpen(false)}
                aria-label="Fechar menu"
              >
                <X size={18} />
              </button>
              <Sidebar onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Conteúdo */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-white/5 bg-ink-950/70 backdrop-blur-xl">
          <div className="mx-auto flex w-full max-w-[1760px] items-center gap-3 px-4 py-6 sm:px-6 sm:py-8">
            <button
              className="btn-ghost h-10 w-10 !p-0 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-accent/80">
                {greeting()}
              </p>
              <h1 className="truncate text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Olá, {name}
                <span className="hidden sm:inline">
                  <span className="ml-1 text-zinc-600">·</span>{" "}
                  <span className="text-base font-normal capitalize text-zinc-500">
                    {formatFullDate()}
                  </span>
                </span>
              </h1>
            </div>

            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <NotificationBell />
              <ProfileMenu />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1760px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>

      <FloatingAssistant />
      {/* <HourlyReminder /> — desativado por enquanto */}
    </div>
  );
}

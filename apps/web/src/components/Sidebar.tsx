import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { isToday } from "date-fns";
import { cn } from "@/lib/cn";
import { useTasks } from "@/hooks/useTasks";
import { useUpcomingEvents } from "@/hooks/useEvents";

type Leaf = { kind: "link"; to: string; label: string; end?: boolean };
type Group = {
  kind: "group";
  label: string;
  children: { to: string; label: string; end?: boolean }[];
};
type Item = Leaf | Group;

const NAV: Item[] = [
  { kind: "link", to: "/", label: "Dashboard", end: true },
  { kind: "link", to: "/assistente", label: "Assistente" },
  { kind: "link", to: "/agenda", label: "Agenda" },
  { kind: "link", to: "/tarefas", label: "Tarefas" },
  { kind: "link", to: "/financeiro", label: "Financeiro pessoal" },
  { kind: "link", to: "/rotina", label: "Rotina" },
  { kind: "link", to: "/metas", label: "Metas e objetivos" },
  {
    kind: "group",
    label: "Projetos",
    children: [
      { to: "/projetos", label: "Visão geral", end: true },
      { to: "/projetos/kanban", label: "Kanban" },
    ],
  },
  {
    kind: "group",
    label: "Workspace",
    children: [
      { to: "/workspace/crm", label: "CRM" },
      { to: "/workspace/financeiro", label: "Financeiro" },
      { to: "/workspace/clientes", label: "Clientes" },
    ],
  },
  { kind: "link", to: "/apis", label: "APIs" },
  { kind: "link", to: "/config", label: "Configurações" },
];

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-white/10 px-1.5 text-[11px] font-medium text-zinc-300">
      {count}
    </span>
  );
}

function LeafLink({
  item,
  badge = 0,
  onNavigate,
  nested = false,
}: {
  item: { to: string; label: string; end?: boolean };
  badge?: number;
  onNavigate?: () => void;
  nested?: boolean;
}) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          "relative flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors",
          nested && "py-2 pl-6 text-[13px]",
          isActive
            ? "bg-white/[0.06] font-medium text-white"
            : "text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-200",
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-accent" />
          )}
          <span>{item.label}</span>
          <Badge count={badge} />
        </>
      )}
    </NavLink>
  );
}

function GroupBlock({
  group,
  onNavigate,
}: {
  group: Group;
  onNavigate?: () => void;
}) {
  const location = useLocation();
  const hasActiveChild = group.children.some((c) =>
    location.pathname.startsWith(c.to),
  );
  const [clicked, setClicked] = useState(false);
  const [hovered, setHovered] = useState(false);
  const expanded = clicked || hovered || hasActiveChild;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={() => setClicked((v) => !v)}
        aria-expanded={expanded}
        className={cn(
          "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors",
          hasActiveChild
            ? "text-white"
            : "text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-200",
        )}
      >
        <span>{group.label}</span>
        <ChevronDown
          size={15}
          className={cn(
            "text-zinc-500 transition-transform duration-200",
            expanded && "rotate-180",
          )}
        />
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-0.5 flex flex-col gap-0.5 border-l border-white/5 pl-2">
              {group.children.map((child) => (
                <LeafLink
                  key={child.to}
                  item={child}
                  onNavigate={onNavigate}
                  nested
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { data: tasks = [] } = useTasks();
  const { data: events = [] } = useUpcomingEvents(14);

  const pendingTasks = tasks.filter((t) => t.status !== "done").length;
  const todayEvents = events.filter((e) => isToday(new Date(e.starts_at))).length;

  const badgeFor = (to: string): number => {
    if (to === "/tarefas") return pendingTasks;
    if (to === "/agenda") return todayEvents;
    return 0;
  };

  return (
    <div className="flex h-full flex-col p-4">
      {/* Wordmark */}
      <div className="mb-7 px-3 pt-2">
        <span className="text-xl font-semibold lowercase tracking-tight">
          <span className="text-white">second</span>
          <span className="text-accent">mind</span>
        </span>
      </div>

      <nav className="flex flex-col gap-0.5">
        {NAV.map((item) =>
          item.kind === "group" ? (
            <GroupBlock key={item.label} group={item} onNavigate={onNavigate} />
          ) : (
            <LeafLink
              key={item.to}
              item={item}
              badge={badgeFor(item.to)}
              onNavigate={onNavigate}
            />
          ),
        )}
      </nav>

      {/* Status */}
      <div className="mt-auto flex items-center gap-2 px-3 py-2 text-xs text-zinc-500">
        <span className="h-2 w-2 rounded-full bg-success shadow-[0_0_8px_rgba(123,191,143,0.7)]" />
        online
      </div>
    </div>
  );
}

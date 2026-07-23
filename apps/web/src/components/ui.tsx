import { motion } from "framer-motion";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function SectionCard({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={`card p-5 ${className}`}
    >
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between">
          {title && (
            <h2 className="text-sm font-semibold text-zinc-300">{title}</h2>
          )}
          {action}
        </div>
      )}
      {children}
    </motion.section>
  );
}

export function EmptyState({
  icon,
  title,
  hint,
}: {
  icon?: ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      {icon && <div className="text-zinc-600">{icon}</div>}
      <p className="text-sm font-medium text-zinc-400">{title}</p>
      {hint && <p className="max-w-xs text-xs text-zinc-600">{hint}</p>}
    </div>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-zinc-500">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-600 border-t-accent" />
      {label ?? "Carregando..."}
    </div>
  );
}

export function StatCard({
  label,
  value,
  tone = "default",
  icon,
  hint,
}: {
  label: string;
  value: string;
  tone?: "default" | "success" | "danger";
  icon?: ReactNode;
  /** Detalhe curto abaixo do valor (ex.: como o número foi composto). */
  hint?: string;
}) {
  const toneClass =
    tone === "success"
      ? "text-success"
      : tone === "danger"
        ? "text-danger"
        : "text-white";
  return (
    <div className="card flex items-center gap-4 p-4">
      {icon && (
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/5 text-accent">
          {icon}
        </span>
      )}
      <div className="min-w-0">
        <p className="text-xs text-zinc-500">{label}</p>
        <p className={`truncate text-lg font-semibold ${toneClass}`}>{value}</p>
        {hint && <p className="truncate text-[11px] text-zinc-600">{hint}</p>}
      </div>
    </div>
  );
}

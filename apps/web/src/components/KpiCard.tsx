import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { CountUp } from "./CountUp";
import { cn } from "@/lib/cn";

export const fadeItem = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
  },
};

export function KpiCard({
  label,
  value,
  format,
  icon,
  hint,
  tone = "default",
}: {
  label: string;
  value: number;
  format: (n: number) => string;
  icon: ReactNode;
  hint?: string;
  tone?: "default" | "gold" | "danger";
}) {
  const valueColor =
    tone === "gold"
      ? "text-accent"
      : tone === "danger"
        ? "text-danger"
        : "text-white";

  return (
    <motion.div
      variants={fadeItem}
      className="card group relative overflow-hidden p-5"
    >
      {/* brilho sutil no hover */}
      <div className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full bg-accent/10 opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100" />
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">
          {label}
        </span>
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/5 text-accent">
          {icon}
        </span>
      </div>
      <p className={cn("text-2xl font-semibold tracking-tight", valueColor)}>
        <CountUp value={value} format={format} />
      </p>
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </motion.div>
  );
}

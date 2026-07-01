import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DaySeriesPoint } from "@/hooks/useDashboard";
import { formatCurrency } from "@/lib/format";

const GOLD = "#c8a24a";
const SOFT = "#e0c480";

function TooltipBox({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-ink-800/95 px-3 py-2 text-xs shadow-card backdrop-blur">
      <p className="mb-1 font-medium text-zinc-300">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-zinc-400">
          <span
            className="h-2 w-2 rounded-full"
            style={{ background: p.color }}
          />
          {p.name === "income" ? "Receita" : "Despesa"}:{" "}
          <span className="font-medium text-zinc-100">
            {formatCurrency(Math.round(p.value * 100))}
          </span>
        </p>
      ))}
    </div>
  );
}

export function AreaTrend({ data }: { data: DaySeriesPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={GOLD} stopOpacity={0.35} />
            <stop offset="100%" stopColor={GOLD} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="grayFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a1a1aa" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#a1a1aa" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
        <XAxis
          dataKey="date"
          tick={{ fill: "#71717a", fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
          minTickGap={24}
        />
        <YAxis
          tick={{ fill: "#71717a", fontSize: 11 }}
          tickLine={false}
          axisLine={false}
          width={48}
          tickFormatter={(v: number) => (v >= 1000 ? `${v / 1000}k` : `${v}`)}
        />
        <Tooltip content={<TooltipBox />} cursor={{ stroke: "rgba(255,255,255,0.1)" }} />
        <Area
          type="monotone"
          dataKey="expense"
          stroke="#a1a1aa"
          strokeWidth={2}
          fill="url(#grayFill)"
          animationDuration={900}
        />
        <Area
          type="monotone"
          dataKey="income"
          stroke={SOFT}
          strokeWidth={2}
          fill="url(#goldFill)"
          animationDuration={900}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

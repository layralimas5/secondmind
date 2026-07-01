import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

/** Donut Receita × Despesa (valores em centavos). */
export function MiniDonut({
  incomeCents,
  expenseCents,
}: {
  incomeCents: number;
  expenseCents: number;
}) {
  const total = incomeCents + expenseCents;
  const data =
    total === 0
      ? [{ name: "Vazio", value: 1, color: "#27272a" }]
      : [
          { name: "Receitas", value: incomeCents, color: "#c8a24a" },
          { name: "Despesas", value: expenseCents, color: "#52525b" },
        ];

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={160}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            innerRadius={52}
            outerRadius={70}
            paddingAngle={total === 0 ? 0 : 3}
            startAngle={90}
            endAngle={-270}
            stroke="none"
          >
            {data.map((d) => (
              <Cell key={d.name} fill={d.color} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[11px] text-zinc-500">Despesas</span>
        <span className="text-sm font-semibold text-white">
          {total === 0 ? "—" : `${Math.round((expenseCents / total) * 100)}%`}
        </span>
      </div>
    </div>
  );
}

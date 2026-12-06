"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { OwnerDashboard } from "@/lib/types";
import { useMoney } from "./providers";

const series = [
  { key: "income", label: "Money received", color: "var(--series-1)" },
  { key: "expense", label: "Expenses", color: "var(--series-2)" },
] as const;

export function TrendChart({ data }: { data: OwnerDashboard["trend"] }) {
  const money = useMoney();
  const compact = Math.max(...data.flatMap((d) => [d.income, d.expense])) >= 10_000;
  const tick = { fill: "var(--soft)", fontSize: 13 };
  return (
    <>
      <ul className="mb-3 flex gap-5 text-sm text-soft">
        {series.map((s) => <li key={s.key} className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</li>)}
      </ul>
      <div className="h-60" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--line)" }} tick={tick} />
            <YAxis width={44} tickLine={false} axisLine={false} tick={tick} tickFormatter={(v: number) => (compact && v ? `${v / 1000}K` : v.toLocaleString("en-US"))} />
            <Tooltip cursor={{ fill: "var(--brand-tint)", opacity: 0.5 }} isAnimationActive={false}
              content={({ active, payload, label }) => active && payload?.length ? (
                <div className="rounded-lg border border-line bg-panel px-3 py-2 text-sm shadow-lg">
                  <p className="mb-1 font-semibold">{label}</p>
                  {series.map((s) => (
                    <p key={s.key} className="flex items-center gap-2"><span className="h-0.5 w-3" style={{ background: s.color }} /><span className="font-medium">{money(payload[0].payload[s.key])}</span><span className="text-soft">{s.label}</span></p>
                  ))}
                </div>
              ) : null} />
            {series.map((s) => <Bar key={s.key} dataKey={s.key} fill={s.color} maxBarSize={22} radius={[4, 4, 0, 0]} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-sm">
        <summary className="w-fit text-soft">Show as table</summary>
        <div className="table-wrap">
          <table className="data mt-2">
            <thead><tr><th>Month</th><th className="n">Received</th><th className="n">Expenses</th></tr></thead>
            <tbody>{data.map((d) => <tr key={d.month}><td>{d.label} {d.month.slice(0, 4)}</td><td className="n">{money(d.income)}</td><td className="n">{money(d.expense)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </>
  );
}

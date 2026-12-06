"use client";

import Link from "next/link";
import { MonthPicker } from "@/components/inputs";
import { useApi, useMoney, useMonth, useSetup } from "@/components/providers";
import { Card, Empty, Loaded, Notice, PageHeader } from "@/components/ui";
import { num } from "@/lib/format";
import type { Settlement } from "@/lib/types";

export default function MealRatePage() {
  const month = useMonth();
  const money = useMoney();
  const setup = useSetup().data!;
  const query = useApi<Settlement>(`settlements/${month}`);
  const outside = setup.categories.filter((c) => c.isActive && !c.includeInMealRate).map((c) => c.name);
  return (
    <>
      <PageHeader title="Meal Calculation"><MonthPicker /></PageHeader>
      <Loaded query={query}>
        {({ result: r }) => (
          <div className="space-y-5">
            {r.mealExpenseTotal > 0 && r.totalMeals === 0 && <Notice>There are meal expenses but no meals yet.</Notice>}
            <section className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-xl border border-line bg-panel p-5 sm:p-6" aria-label="Meal rate calculation">
              <div><p className="text-soft">Meal expenses</p><p className="text-3xl font-semibold">{money(r.mealExpenseTotal)}</p></div>
              <span className="text-3xl text-soft" aria-label="divided by">÷</span>
              <div><p className="text-soft">Total meals</p><p className="text-3xl font-semibold">{num(r.totalMeals)}</p></div>
              <span className="text-3xl text-soft" aria-label="equals">=</span>
              <div><p className="text-soft">Meal rate</p><p className="text-5xl font-semibold tracking-tight text-brand">{money(Math.round(r.mealRate * 100) / 100)}</p></div>
            </section>
            <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.4fr]">
              <Card title="Meal expenses" flush>
                {!r.mealExpenses.length ? <Empty title="No meal expenses this month" /> : (
                  <table className="data"><tbody>{r.mealExpenses.map((e) => <tr key={e.label}><td>{e.label}</td><td className="n">{money(e.amount)}</td></tr>)}</tbody><tfoot><tr><td>Total</td><td className="n">{money(r.mealExpenseTotal)}</td></tr></tfoot></table>
                )}
                <p className="border-t border-line px-5 py-3 text-sm text-soft">Not included: house rent{!setup.settings.khalaInMealRate && ", Khala salary"}{outside.length > 0 && `, ${outside.join(", ")}`}. <Link href="/settings" className="text-brand underline">Change in settings</Link></p>
              </Card>
              <Card title="Meal cost by member" flush>
                <div className="table-wrap">
                  <table className="data">
                    <thead><tr><th>Member</th><th className="n">Meals</th><th className="n">Rate</th><th className="n">Meal cost</th></tr></thead>
                    <tbody>{r.members.map((m) => <tr key={m.memberId}><td>{m.name}</td><td className="n">{num(m.meals)}</td><td className="n text-soft">× {num(r.mealRate)}</td><td className="n font-semibold">{money(m.mealCost)}</td></tr>)}</tbody>
                    <tfoot><tr><td>Total</td><td className="n">{num(r.totalMeals)}</td><td /><td className="n">{money(r.totals.mealCost)}</td></tr></tfoot>
                  </table>
                </div>
              </Card>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}

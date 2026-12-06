"use client";

import { date, num } from "@/lib/format";
import type { MealMonth } from "@/lib/types";
import { Empty } from "./ui";

/** One member's meals, day by day. */
export function MealCalendar({ meals, memberId }: { meals: MealMonth; memberId: number }) {
  const mine = meals.entries.filter((e) => e.memberId === memberId);
  const types = meals.mealTypes.filter((t) => t.isActive || mine.some((e) => e.mealTypeId === t.id));
  const days = [...new Set(mine.map((e) => e.date))];
  if (!days.length) return <Empty title="No meals this month" />;
  const sum = (rows: typeof mine) => num(rows.reduce((total, e) => total + e.quantity, 0));
  return (
    <div className="table-wrap">
      <table className="data">
        <thead><tr><th>Date</th>{types.map((t) => <th key={t.id} className="n">{t.name}</th>)}<th className="n">Total</th></tr></thead>
        <tbody>
          {days.map((day) => {
            const rows = mine.filter((e) => e.date === day);
            return <tr key={day}><td className="whitespace-nowrap">{date(day, { weekday: "short", day: "numeric", month: "short" })}</td>{types.map((t) => <td key={t.id} className="n">{sum(rows.filter((e) => e.mealTypeId === t.id))}</td>)}<td className="n font-semibold">{sum(rows)}</td></tr>;
          })}
        </tbody>
        <tfoot><tr><td>Total</td>{types.map((t) => <td key={t.id} className="n">{sum(mine.filter((e) => e.mealTypeId === t.id))}</td>)}<td className="n">{sum(mine)}</td></tr></tfoot>
      </table>
    </div>
  );
}

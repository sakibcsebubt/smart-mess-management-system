import { date, num } from "./format";
import type { MealMonth } from "./types";
import { Card, Empty, Row } from "./ui";

export function MealList({ meals, memberId }: { meals: MealMonth; memberId: number }) {
  const mine = meals.entries.filter((e) => e.memberId === memberId);
  const days = [...new Set(mine.map((e) => e.date))].reverse();
  const name = (id: number) => meals.mealTypes.find((t) => t.id === id)?.name ?? "";
  return (
    <Card title={`${num(mine.reduce((x, e) => x + e.quantity, 0))} meals this month`}>
      {!days.length && <Empty text="No meals this month." />}
      {days.map((d, i) => {
        const rows = mine.filter((e) => e.date === d);
        return <Row key={d} first={i === 0} title={date(d, { weekday: "short", day: "numeric", month: "short" })} note={rows.map((e) => `${name(e.mealTypeId)} ${num(e.quantity)}`).join(", ")} value={num(rows.reduce((x, e) => x + e.quantity, 0))} />;
      })}
    </Card>
  );
}

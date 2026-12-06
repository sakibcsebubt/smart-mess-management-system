"use client";

import { MonthPicker } from "@/components/inputs";
import { MealCalendar } from "@/components/meal-calendar";
import { useApi, useMe, useMonth } from "@/components/providers";
import { BarList, Card, Empty, Loaded, PageHeader } from "@/components/ui";
import { num } from "@/lib/format";
import type { MealMonth } from "@/lib/types";

export default function MyMealsPage() {
  const me = useMe().data!;
  const month = useMonth();
  const query = useApi<MealMonth>(`meals/month?month=${month}`);
  return (
    <>
      <PageHeader title="My Meals"><MonthPicker /></PageHeader>
      <Loaded query={query}>
        {(data) => (
          <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
            <Card title="Day by day" flush><MealCalendar meals={data} memberId={me.memberId!} /></Card>
            <Card title={`Whole mess: ${num(data.total)} meals`}>{data.members.length ? <BarList items={data.members.map((m) => ({ name: m.name, amount: m.total }))} format={num} /> : <Empty title="No meals this month" />}</Card>
          </div>
        )}
      </Loaded>
    </>
  );
}

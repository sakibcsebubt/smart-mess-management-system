"use client";

import Link from "next/link";
import { MonthPicker } from "@/components/inputs";
import { BalancePanel, FundPanel, RecentBazarList } from "@/components/panels";
import { useApi, useMoney, useMonth } from "@/components/providers";
import { Card, Empty, Loaded, PageHeader, Stat, StatRow } from "@/components/ui";
import { date, num } from "@/lib/format";
import type { MemberDashboard } from "@/lib/types";

export function MemberHome() {
  const month = useMonth();
  const money = useMoney();
  const query = useApi<MemberDashboard>(`dashboard/me?month=${month}`);
  return (
    <>
      <PageHeader title="Dashboard"><MonthPicker /></PageHeader>
      <Loaded query={query} rows={8}>
        {({ statement, fund, todayMeals, dailyMeals, recentBazar }) => {
          const m = statement.member;
          return (
            <div className="space-y-5">
              <div className="grid gap-5 lg:grid-cols-2">
                <BalancePanel member={m} isClosed={statement.isClosed} />
                <FundPanel fund={fund} />
              </div>
              <StatRow className="lg:grid-cols-4!">
                <Stat label="My meals today" value={num(todayMeals)} />
                <Stat label="My meals this month" value={num(m.meals)} note={`of ${num(statement.totalMeals)}`} />
                <Stat label="Meal rate" value={money(Math.round(statement.mealRate * 100) / 100)} />
                <Stat label="My meal cost" value={money(m.mealCost)} />
                <Stat label="House rent" value={money(m.rent)} />
                <Stat label="Khala bill" value={money(m.khala)} />
                <Stat label="Utilities and other" value={money(m.utility + m.other)} />
                <Stat label="My unused bazar deposit" value={money(m.depositCredit)} />
              </StatRow>
              <div className="grid items-start gap-5 lg:grid-cols-2">
                <Card title="My recent meals" action={<Link href="/my/meals" className="text-sm font-medium text-brand hover:underline">All meals</Link>} flush>
                  {dailyMeals.length === 0 && <Empty title="No meals this month" />}
                  <ul className="divide-y divide-line">
                    {dailyMeals.slice(-5).reverse().map((d) => <li key={d.date} className="flex justify-between px-5 py-3"><span>{date(d.date)}</span><span className="font-semibold">{num(d.total)}</span></li>)}
                  </ul>
                </Card>
                <Card title="Recent mess bazar" flush><RecentBazarList items={recentBazar} /></Card>
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

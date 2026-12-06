"use client";

import Link from "next/link";
import { MonthPicker } from "@/components/inputs";
import { FundPanel, RecentBazarList } from "@/components/panels";
import { useApi, useMoney, useMonth, useSetup } from "@/components/providers";
import { TrendChart } from "@/components/trend-chart";
import { BarList, Card, Empty, Loaded, PageHeader, Stat, StatRow } from "@/components/ui";
import { dateTime, num } from "@/lib/format";
import type { OwnerDashboard } from "@/lib/types";

const More = ({ href, children }: { href: string; children: string }) => <Link href={href} className="text-sm font-medium text-brand hover:underline">{children}</Link>;

export function OwnerHome() {
  const month = useMonth();
  const money = useMoney();
  const zone = useSetup().data?.settings.timeZone;
  const query = useApi<OwnerDashboard>(`dashboard?month=${month}`);
  return (
    <>
      <PageHeader title="Dashboard"><MonthPicker /></PageHeader>
      <Loaded query={query} rows={8}>
        {(d) => (
          <div className="space-y-5">
            <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
              <FundPanel fund={d.fund} />
              <Card title="Today's meals" action={<More href="/meals">Enter meals</More>}>
                <p className="text-4xl font-semibold">{num(d.todayMeals)}</p>
                {d.todayByType.length === 0 ? <p className="mt-1 text-soft">No meals entered for today yet.</p> : (
                  <dl className="mt-3 flex flex-wrap gap-x-7 gap-y-2">
                    {d.todayByType.map((t) => <div key={t.name}><dt className="text-sm text-soft">{t.name}</dt><dd className="text-lg font-semibold">{num(t.amount)}</dd></div>)}
                  </dl>
                )}
              </Card>
            </div>
            <StatRow className="lg:grid-cols-5!">
              <Stat label="Active members" value={d.activeMembers} />
              <Stat label="Meals this month" value={num(d.monthMeals)} />
              <Stat label="Meal rate" value={money(Math.round(d.mealRate * 100) / 100)} />
              <Stat label="Payments received" value={money(d.payments)} />
              <Stat label="Outstanding" value={money(d.outstanding)} tone={d.outstanding > 0 ? "bad" : undefined} />
              <Stat label="House rent" value={money(d.rent)} />
              <Stat label="Khala salary" value={money(d.khala)} />
              <Stat label="Utilities and household" value={money(d.utilities)} />
              <Stat label="Bazar" value={money(d.fund.spent)} />
              <Stat label="Total expenses" value={money(d.totalExpenses)} />
            </StatRow>
            <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
              <Card title="Money received and expenses"><TrendChart data={d.trend} /></Card>
              <Card title="Where the money went">
                {d.expenseBreakdown.length ? <BarList items={d.expenseBreakdown} format={money} /> : <p className="text-soft">No expenses this month.</p>}
              </Card>
            </div>
            <Card title="Member balances" action={<More href="/settlement">Open settlement</More>} flush>
              {d.balances.length === 0 ? <Empty title="No members yet"><More href="/members">Add the first member</More></Empty> : (
                <div className="table-wrap">
                  <table className="data">
                    <thead><tr><th>Member</th><th className="n">Payable</th><th className="n">Paid</th><th className="n">Balance</th></tr></thead>
                    <tbody>
                      {d.balances.map((b) => (
                        <tr key={b.memberId}>
                          <td><Link href={`/members/${b.memberId}`} className="hover:underline">{b.name}</Link></td>
                          <td className="n">{money(b.payable)}</td><td className="n">{money(b.paid)}</td>
                          <td className={`n font-semibold ${b.balance > 0 ? "text-bad" : "text-good"}`}>{b.balance > 0 ? `${money(b.balance)} due` : b.balance < 0 ? `${money(-b.balance)} advance` : "Settled"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <Card title="Meals by member">{d.mealsByMember.length ? <BarList items={d.mealsByMember} format={num} /> : <p className="text-soft">No meals this month.</p>}</Card>
              <Card title="Bazar deposits by member" action={<More href="/deposits">All deposits</More>}>{d.depositsByMember.length ? <BarList items={d.depositsByMember} format={money} /> : <p className="text-soft">No deposits this month.</p>}</Card>
              <Card title="Recent bazar" action={<More href="/bazar">All bazar</More>} flush><RecentBazarList items={d.recentBazar} /></Card>
              <Card title="Recent activity" action={<More href="/activity">Full log</More>} flush>
                {d.recentActivity.length === 0 && <Empty title="Nothing recorded yet" />}
                <ul className="divide-y divide-line">
                  {d.recentActivity.map((a) => <li key={a.id} className="px-5 py-3"><p>{a.summary}</p><p className="text-sm text-soft">{a.userName}, {dateTime(a.at, zone)}</p></li>)}
                </ul>
              </Card>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}

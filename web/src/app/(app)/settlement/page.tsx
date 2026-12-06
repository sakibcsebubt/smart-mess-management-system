"use client";

import { Lock, LockOpen, PiggyBank } from "lucide-react";
import Link from "next/link";
import { MonthPicker } from "@/components/inputs";
import { useApi, useApp, useMoney, useMonth, useSave, useSetup } from "@/components/providers";
import { Button, Card, Empty, Loaded, Notice, PageHeader, Stat, StatRow } from "@/components/ui";
import { dateTime, num } from "@/lib/format";
import type { Settlement } from "@/lib/types";

export default function SettlementPage() {
  const month = useMonth();
  const money = useMoney();
  const { confirm } = useApp();
  const zone = useSetup().data?.settings.timeZone;
  const { save, busy } = useSave();
  const query = useApi<Settlement>(`settlements/${month}`);

  async function allocate(s: Settlement) {
    const body = "Each member's unused bazar deposit pays for their meal cost of this month, as far as it goes. This is recorded as a payment. The bazar fund does not change.";
    if (await confirm({ title: `Use deposits for meals of ${s.result.periodLabel}?`, body, action: "Use deposits" })) await save("POST", `settlements/${month}/allocate-deposits`, undefined, "Deposits used for meals");
  }
  async function close({ result: r }: Settlement) {
    const body = (
      <>
        <p>Nobody can change meals, bazar, deposits, bills or payments of this month afterwards. Balances move to the next month and every member gets a statement.</p>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-ink">
          {([["Total expenses", r.totals.expenses], ["Payments", r.totals.payments], ["Bazar deposits", r.fund.deposited], ["Remaining bazar balance", r.fund.remaining], ["Outstanding", r.totals.outstanding]] as const).map(([label, value]) => <div key={label} className="contents"><dt>{label}</dt><dd className="text-right font-semibold">{money(value)}</dd></div>)}
        </dl>
      </>
    );
    if (await confirm({ title: `Close ${r.periodLabel}?`, body, action: "Close month" })) await save("POST", `settlements/${month}/close`, undefined, `${r.periodLabel} closed`);
  }
  async function reopen(s: Settlement) {
    const answer = await confirm({ title: `Reopen ${s.result.periodLabel}?`, body: "The month can be changed again and must be closed again afterwards. Reopening is written to the activity log.", action: "Reopen month", danger: true, reason: true });
    if (answer) await save("POST", `settlements/${month}/reopen`, answer, "Month reopened");
  }

  return (
    <>
      <PageHeader title="Monthly Settlement"><MonthPicker /></PageHeader>
      <Loaded query={query} rows={8}>
        {(s) => {
          const { result: r } = s;
          const canAllocate = !s.isClosed && r.members.some((m) => m.depositCredit > 0 && m.mealCost > m.allocated);
          return (
            <div className="space-y-5">
              <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel px-5 py-4">
                <p className="min-w-0 flex-1 basis-64">{s.isClosed ? `Closed on ${dateTime(s.closedAt!, zone)}. These figures are final.` : s.closeBlockedBy ?? "Everything is ready. Check the figures below, then close the month."}</p>
                <div className="flex flex-wrap gap-2">
                  {canAllocate && <Button variant="secondary" busy={busy} onClick={() => allocate(s)}><PiggyBank className="size-4" aria-hidden />Use deposits for meals</Button>}
                  {s.canReopen && <Button variant="secondary" busy={busy} onClick={() => reopen(s)}><LockOpen className="size-4" aria-hidden />Reopen month</Button>}
                  {!s.isClosed && <Button disabled={!s.canClose} busy={busy} onClick={() => close(s)}><Lock className="size-4" aria-hidden />Close month</Button>}
                </div>
              </div>
              {r.problems.length > 0 && <Notice><ul>{r.problems.map((p) => <li key={p}>{p}</li>)}</ul></Notice>}
              <StatRow className="lg:grid-cols-4!">
                <Stat label="Total expenses" value={money(r.totals.expenses)} />
                <Stat label="Payments" value={money(r.totals.payments)} />
                <Stat label="Outstanding" value={money(r.totals.outstanding)} tone={r.totals.outstanding > 0 ? "bad" : undefined} />
                <Stat label="Paid in advance" value={money(r.totals.advance)} />
                <Stat label="Meal rate" value={money(Math.round(r.mealRate * 100) / 100)} note={`${num(r.totalMeals)} meals`} />
                <Stat label="Bazar deposits" value={money(r.fund.deposited)} />
                <Stat label="Bazar spent" value={money(r.fund.spent)} />
                <Stat label="Remaining bazar balance" value={money(r.fund.remaining)} tone={r.fund.remaining < 0 ? "bad" : undefined} />
              </StatRow>
              <Card title="Member statements" flush>
                {!r.members.length ? <Empty title="No members in this month" /> : (
                  <div className="table-wrap">
                    <table className="data">
                      <thead><tr><th>Member</th>{["Meals", "Meal cost", "Rent", "Khala", "Utilities", "Other", "Previous", "Payable", "Paid", "Balance"].map((h) => <th key={h} className="n">{h}</th>)}</tr></thead>
                      <tbody>
                        {r.members.map((m) => (
                          <tr key={m.memberId}>
                            <td><Link href={`/members/${m.memberId}`} className="font-medium text-brand hover:underline">{m.name}</Link></td>
                            <td className="n">{num(m.meals)}</td>
                            {[m.mealCost, m.rent, m.khala, m.utility, m.other, m.previousBalance, m.totalPayable, m.payments].map((v, i) => <td key={i} className="n">{money(v)}</td>)}
                            <td className={`n font-semibold ${m.balance > 0 ? "text-bad" : "text-good"}`}>{money(m.balance)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot><tr><td>Total</td><td className="n">{num(r.totalMeals)}</td>{[r.totals.mealCost, r.totals.rent, r.totals.khala, r.totals.utility, r.totals.other, r.totals.previousBalance, r.members.reduce((x, m) => x + m.totalPayable, 0), r.totals.payments, r.totals.outstanding - r.totals.advance].map((v, i) => <td key={i} className="n">{money(v)}</td>)}</tr></tfoot>
                    </table>
                  </div>
                )}
                <p className="border-t border-line px-5 py-3 text-sm text-soft">A positive balance is still to be paid. A negative balance is an advance. Open a member to see how each amount is calculated.</p>
              </Card>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}

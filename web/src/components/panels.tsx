"use client";

import type { Fund, MemberSettlement, RecentBazar } from "@/lib/types";
import { date } from "@/lib/format";
import { useMoney } from "./providers";
import { Empty } from "./ui";

/** The bazar fund: what is left, and how it got there. */
export function FundPanel({ fund }: { fund: Fund }) {
  const money = useMoney();
  const available = fund.opening + fund.deposited - fund.withdrawn;
  const used = available > 0 ? Math.min((fund.spent / available) * 100, 100) : fund.spent > 0 ? 100 : 0;
  return (
    <section className="rounded-xl bg-[#0b4a35] p-5 text-white sm:p-6">
      <h2 className="text-[#bfe0d1]">{fund.remaining < 0 ? "Bazar fund is overspent by" : "Remaining bazar balance"}</h2>
      <p className="mt-1 text-5xl font-semibold tracking-tight">{money(Math.abs(fund.remaining))}</p>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-[#2b6b54]" role="img" aria-label={`${Math.round(used)}% of the fund is spent`}>
        <div className="h-full rounded-full bg-[#f0a63a]" style={{ width: `${used}%` }} />
      </div>
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
        {([["From last month", fund.opening], ["Deposited", fund.deposited], ["Returned", fund.withdrawn], ["Spent", fund.spent]] as const)
          .filter(([label, value]) => value !== 0 || label === "Deposited" || label === "Spent")
          .map(([label, value]) => <div key={label}><dt className="text-sm text-[#bfe0d1]">{label}</dt><dd className="text-lg font-semibold">{money(value)}</dd></div>)}
      </dl>
    </section>
  );
}

export function BalancePanel({ member, isClosed }: { member: MemberSettlement; isClosed: boolean }) {
  const money = useMoney();
  const due = member.balance > 0;
  return (
    <section className="rounded-xl border border-line bg-panel p-5 sm:p-6">
      <h2 className="text-soft">{due ? "Still to pay" : member.balance < 0 ? "Paid in advance" : "Balance"}</h2>
      <p className={`mt-1 text-5xl font-semibold tracking-tight ${due ? "text-bad" : "text-good"}`}>{money(Math.abs(member.balance))}</p>
      <p className="mt-3 text-soft">{money(member.totalPayable)} payable, {money(member.payments)} paid. {isClosed ? "This month is final." : "This can still change until the month is closed."}</p>
    </section>
  );
}

export function RecentBazarList({ items }: { items: RecentBazar[] }) {
  const money = useMoney();
  if (items.length === 0) return <Empty title="No purchases yet" />;
  return (
    <ul className="divide-y divide-line">
      {items.map((b) => (
        <li key={b.id} className="flex items-center justify-between gap-4 px-5 py-3">
          <div className="min-w-0"><p className="truncate">{b.items}</p><p className="text-sm text-soft">{date(b.date)}{b.purchasedBy && `, ${b.purchasedBy}`}</p></div>
          <span className="font-semibold tabular-nums">{money(b.total)}</span>
        </li>
      ))}
    </ul>
  );
}

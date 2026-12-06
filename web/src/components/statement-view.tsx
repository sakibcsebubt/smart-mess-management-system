"use client";

import { date, num, paymentTypes } from "@/lib/format";
import type { Deposit, Payment, Statement } from "@/lib/types";
import { useMoney } from "./providers";
import { Card, Empty } from "./ui";

/** Every amount a member owes, where it comes from, and what was paid. */
export function StatementView({ statement: s }: { statement: Statement }) {
  const money = useMoney();
  const m = s.member;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
      <Card title={`${m.name}, ${s.monthLabel}`} action={<span className="text-sm text-soft">{s.isClosed ? "Final" : "Not final yet"}</span>} flush>
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Expense</th><th>How it is shared</th><th className="n">Bill</th><th className="n">Share</th></tr></thead>
            <tbody>
              {m.charges.map((c, i) => <tr key={i}><td>{c.label}</td><td className="text-soft">{c.basis}{c.kind === "Meal" && ` at ${num(s.mealRate)}`}</td><td className="n text-soft">{money(c.total)}</td><td className="n">{money(c.amount)}</td></tr>)}
              <tr><td>Previous balance</td><td className="text-soft">{m.previousBalance < 0 ? "Advance" : m.previousBalance > 0 ? "Due" : "None"}</td><td /><td className="n">{money(m.previousBalance)}</td></tr>
            </tbody>
            <tfoot>
              <tr><td colSpan={3}>Total payable</td><td className="n">{money(m.totalPayable)}</td></tr>
              <tr><td colSpan={3}>Paid</td><td className="n">{money(-m.payments || 0)}</td></tr>
              <tr className="text-lg"><td colSpan={3}>{m.balance > 0 ? "Still to pay" : "Advance"}</td><td className={`n ${m.balance > 0 ? "text-bad" : "text-good"}`}>{money(Math.abs(m.balance))}</td></tr>
            </tfoot>
          </table>
        </div>
      </Card>
      <div className="space-y-5">
        <Card title="Payments" flush><PaymentLines payments={s.payments} /></Card>
        <Card title="Bazar deposits" flush>
          <DepositLines deposits={s.deposits} />
          <p className="border-t border-line px-5 py-3 text-sm text-soft">Unused deposit: <strong className="text-ink">{money(m.depositCredit)}</strong>. Deposits are kept apart from payments until the owner uses them for meals.</p>
        </Card>
      </div>
    </div>
  );
}

function Lines({ rows, empty }: { rows: { id: number; title: string; note: string; amount: number }[]; empty: string }) {
  const money = useMoney();
  if (!rows.length) return <Empty title={empty} />;
  return (
    <ul className="divide-y divide-line">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-3">
          <div className="min-w-0"><p>{r.title}</p><p className="text-sm text-soft">{r.note}</p></div>
          <span className="font-semibold tabular-nums">{money(r.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

const note = (...parts: (string | null)[]) => parts.filter(Boolean).join(", ");

export const PaymentLines = ({ payments }: { payments: Payment[] }) => (
  <Lines empty="No payments" rows={payments.map((p) => ({ id: p.id, title: paymentTypes[p.type], note: note(date(p.date), p.paymentMethod, p.description), amount: p.type === "Refund" ? -p.amount : p.amount }))} />
);

export const DepositLines = ({ deposits }: { deposits: Deposit[] }) => (
  <Lines empty="No deposits" rows={deposits.map((d) => ({ id: d.id, title: d.kind === "Deposit" ? "Deposit" : "Returned to member", note: note(date(d.date), d.paymentMethod, d.description), amount: d.kind === "Deposit" ? d.amount : -d.amount }))} />
);

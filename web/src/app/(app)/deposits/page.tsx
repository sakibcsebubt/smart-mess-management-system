"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { MemberSelect, MonthPicker } from "@/components/inputs";
import { MoneyForm } from "@/components/money-form";
import { FundPanel } from "@/components/panels";
import { useApi, useMoney, useMonth, useSave } from "@/components/providers";
import { Badge, Button, Card, Empty, IconButton, Loaded, PageHeader } from "@/components/ui";
import { query as url } from "@/lib/api";
import { date } from "@/lib/format";
import type { Deposit, DepositList, FundSummary } from "@/lib/types";

export default function DepositsPage() {
  const month = useMonth();
  const money = useMoney();
  const { remove } = useSave();
  const [memberId, setMemberId] = useState("");
  const [form, setForm] = useState<Deposit | "new" | null>(null);
  const fund = useApi<FundSummary>(`deposits/fund?month=${month}`);
  const list = useApi<DepositList>(url("deposits", { month, memberId }));
  return (
    <>
      <PageHeader title="Bazar Deposits"><MonthPicker /><Button onClick={() => setForm("new")}><Plus className="size-4" aria-hidden />Record deposit</Button></PageHeader>
      {form && <MoneyForm kind="deposit" entry={form === "new" ? undefined : form} onClose={() => setForm(null)} />}
      <div className="space-y-5">
        <Loaded query={fund}>
          {(f) => (
            <>
              <FundPanel fund={f.fund} />
              <Card title="By member" flush>
                {!f.members.length ? <Empty title="No members yet" /> : (
                  <div className="table-wrap">
                    <table className="data">
                      <thead><tr><th>Member</th><th className="n">Deposited this month</th><th className="n">Used for meals this month</th><th className="n">Unused deposit</th></tr></thead>
                      <tbody>{f.members.map((m) => <tr key={m.memberId}><td>{m.name}</td><td className="n">{money(m.deposited)}</td><td className="n">{money(m.allocated)}</td><td className="n font-semibold">{money(m.credit)}</td></tr>)}</tbody>
                    </table>
                  </div>
                )}
              </Card>
            </>
          )}
        </Loaded>
        <Loaded query={list}>
          {(data) => (
            <Card title="Deposit history" flush action={<MemberSelect all aria-label="Member" empty="All members" className="h-9 max-w-48" value={memberId} onChange={(e) => setMemberId(e.target.value)} />}>
              {!data.deposits.length ? <Empty title="No deposits this month">Record the money members give you for bazar.</Empty> : (
                <div className="table-wrap">
                  <table className="data">
                    <thead><tr><th>Date</th><th>Member</th><th>Method</th><th>Description</th><th className="n">Amount</th><th className="no-print"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>
                      {data.deposits.map((d) => (
                        <tr key={d.id}>
                          <td className="whitespace-nowrap">{date(d.date)}</td><td>{d.member}</td><td>{d.paymentMethod}</td>
                          <td className="text-soft">{d.kind === "Withdrawal" && <Badge tone="warn">Returned</Badge>} {d.description}</td>
                          <td className="n font-semibold">{money(d.kind === "Deposit" ? d.amount : -d.amount)}</td>
                          <td className="no-print w-24 py-1.5!"><span className="flex justify-end"><IconButton label="Edit deposit" onClick={() => setForm(d)}><Pencil className="size-4" /></IconButton><IconButton label="Delete deposit" onClick={() => remove(`deposits/${d.id}`, "Delete this deposit?", `${money(d.amount)} of ${d.member} will be removed from the fund.`)}><Trash2 className="size-4" /></IconButton></span></td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot><tr><td colSpan={4}>Total</td><td className="n">{money(data.deposited - data.withdrawn)}</td><td className="no-print" /></tr></tfoot>
                  </table>
                </div>
              )}
            </Card>
          )}
        </Loaded>
      </div>
    </>
  );
}

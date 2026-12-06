"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { MemberSelect, MonthPicker } from "@/components/inputs";
import { MoneyForm } from "@/components/money-form";
import { useApi, useMoney, useMonth, useSave } from "@/components/providers";
import { Button, Card, Empty, IconButton, Loaded, PageHeader } from "@/components/ui";
import { query as url } from "@/lib/api";
import { date, paymentTypes } from "@/lib/format";
import type { Payment, PaymentList } from "@/lib/types";

export default function PaymentsPage() {
  const month = useMonth();
  const money = useMoney();
  const { remove } = useSave();
  const [memberId, setMemberId] = useState("");
  const [form, setForm] = useState<Payment | "new" | null>(null);
  const list = useApi<PaymentList>(url("payments", { month, memberId }));
  return (
    <>
      <PageHeader title="Payments"><MonthPicker /><Button onClick={() => setForm("new")}><Plus className="size-4" aria-hidden />Record payment</Button></PageHeader>
      {form && <MoneyForm kind="payment" entry={form === "new" ? undefined : form} onClose={() => setForm(null)} />}
      <Loaded query={list} rows={6}>
        {(data) => (
          <Card title={`${money(data.total)} received against balances`} flush action={<MemberSelect all aria-label="Member" empty="All members" className="h-9 max-w-48" value={memberId} onChange={(e) => setMemberId(e.target.value)} />}>
            {!data.payments.length ? <Empty title="No payments this month">Bazar deposits are listed on their own page.</Empty> : (
              <div className="table-wrap">
                <table className="data">
                  <thead><tr><th>Date</th><th>Member</th><th>Type</th><th>Method</th><th>Description</th><th className="n">Amount</th><th className="no-print"><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>
                    {data.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="whitespace-nowrap">{date(p.date)}</td><td>{p.member}</td><td>{paymentTypes[p.type]}</td><td>{p.paymentMethod}</td><td className="text-soft">{p.description}</td>
                        <td className="n font-semibold">{money(p.type === "Refund" ? -p.amount : p.amount)}</td>
                        <td className="no-print w-24 py-1.5!"><span className="flex justify-end"><IconButton label="Edit payment" onClick={() => setForm(p)}><Pencil className="size-4" /></IconButton><IconButton label="Delete payment" onClick={() => remove(`payments/${p.id}`, "Delete this payment?", `${money(p.amount)} of ${p.member} will no longer count.`)}><Trash2 className="size-4" /></IconButton></span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        )}
      </Loaded>
    </>
  );
}

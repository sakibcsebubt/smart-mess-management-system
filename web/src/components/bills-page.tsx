"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { date, monthName, shareRules } from "@/lib/format";
import type { Bill, BillKind, BillList } from "@/lib/types";
import { BillForm, PayoutForm } from "./bill-form";
import { FileLink, MonthPicker } from "./inputs";
import { useApi, useMoney, useMonth, useSave } from "./providers";
import { Badge, billTone, Button, Card, Empty, IconButton, Loaded, Notice, PageHeader, Stat, StatRow } from "./ui";

const text = {
  Rent: { title: "House Rent", add: "Add rent", empty: "No rent for this month yet", total: "Rent" },
  Khala: { title: "Khala Bill", add: "Add salary", empty: "No Khala salary for this month yet", total: "Salary" },
  Utility: { title: "Utility & Expenses", add: "Add expense", empty: "No bills for this month yet", total: "Total" },
};

export function BillsPage({ kind }: { kind: BillKind }) {
  const month = useMonth()!;
  const money = useMoney();
  const { remove } = useSave();
  const t = text[kind];
  const query = useApi<BillList>(`bills?kind=${kind}&month=${month}`);
  const history = useApi<BillList>(`bills?kind=${kind}`);
  const [form, setForm] = useState<Bill | "new" | null>(null);
  const [paying, setPaying] = useState<Bill | null>(null);

  return (
    <>
      <PageHeader title={t.title}><MonthPicker />{(kind !== "Rent" || query.data?.bills.length === 0) && <Button onClick={() => setForm("new")}><Plus className="size-4" aria-hidden />{t.add}</Button>}</PageHeader>
      {form && <BillForm kind={kind} month={month} bill={form === "new" ? undefined : form} onClose={() => setForm(null)} />}
      {paying && <PayoutForm bill={paying} onClose={() => setPaying(null)} />}
      <Loaded query={query} rows={6}>
        {(data) => (
          <div className="space-y-5">
            <StatRow><Stat label={t.total} value={money(data.total)} /><Stat label="Paid out" value={money(data.paid)} /><Stat label="Still to pay out" value={money(data.due)} tone={data.due > 0 ? "bad" : undefined} /><Stat label="Unpaid from earlier months" value={money(data.earlierDue)} tone={data.earlierDue > 0 ? "bad" : undefined} /></StatRow>
            {data.earlier.length > 0 && (
              <Notice>
                <ul className="space-y-1">{data.earlier.map((b) => <li key={b.id}>{b.label} of {monthName(b.month)}: {money(b.due)} unpaid. <button type="button" className="font-semibold underline" onClick={() => setPaying(b)}>Pay now</button></li>)}</ul>
              </Notice>
            )}
            {data.bills.length === 0 && <Card><Empty title={t.empty} /></Card>}
            {data.bills.map((b) => (
              <Card key={b.id} flush title={<span className="flex flex-wrap items-center gap-2">{b.label}{b.payee && <span className="font-normal text-soft">{b.payee}</span>}<Badge tone={billTone[b.status]}>{b.status}</Badge></span>}
                action={<span className="flex items-center gap-1"><strong className="mr-1 text-lg">{money(b.total)}</strong>{b.due > 0 && <Button small variant="secondary" onClick={() => setPaying(b)}>Record payment</Button>}<IconButton label="Edit" onClick={() => setForm(b)}><Pencil className="size-4" /></IconButton><IconButton label="Delete" onClick={() => remove(`bills/${b.id}`, `Delete this ${b.label.toLowerCase()}?`, "It will no longer be shared between members.")}><Trash2 className="size-4" /></IconButton></span>}>
                <div className="grid md:grid-cols-2 md:divide-x md:divide-line">
                  <div className="p-5">
                    <h3 className="mb-2 text-sm text-soft">{b.inMealRate ? "Sharing" : `Shared: ${shareRules[b.shareRule].toLowerCase()}`}</h3>
                    {b.inMealRate ? <p>Included in the meal rate, so it is not shared separately.</p> : <ul className="space-y-1.5">{b.shares.map((s) => <li key={s.memberId} className="flex justify-between gap-3"><span>{s.name} {b.shareRule === "ByDays" && <span className="text-sm text-soft">{s.basis}</span>}</span><span className="tabular-nums">{money(s.amount)}</span></li>)}</ul>}
                  </div>
                  <div className="p-5 max-md:border-t max-md:border-line">
                    <h3 className="mb-2 text-sm text-soft">Paid out</h3>
                    {b.payouts.length === 0 && <p>Nothing paid yet.</p>}
                    <ul className="space-y-1">{b.payouts.map((p) => <li key={p.id} className="flex items-center justify-between gap-2"><span>{date(p.date)} <span className="text-sm text-soft">{[p.paymentMethod, p.notes].filter(Boolean).join(", ")}</span></span><span className="flex items-center tabular-nums">{money(p.amount)}<IconButton label="Delete this payment" onClick={() => remove(`bills/payouts/${p.id}`, "Delete this payment?", `${money(p.amount)} will count as unpaid again.`)}><Trash2 className="size-4" /></IconButton></span></li>)}</ul>
                    {b.due > 0 && b.paid > 0 && <p className="mt-2 font-medium text-bad">{money(b.due)} still due</p>}
                    <p className="mt-3 flex flex-wrap gap-x-4 text-sm text-soft">{b.additionalAmount > 0 && <span>Includes {money(b.additionalAmount)} additional charges</span>}{b.dueDate && <span>Due {date(b.dueDate)}</span>}{b.notes && <span>{b.notes}</span>}{b.receiptId && <FileLink id={b.receiptId} />}</p>
                  </div>
                </div>
              </Card>
            ))}
            {!!history.data?.bills.length && (
              <Card title="History" flush>
                <div className="table-wrap max-h-96 overflow-y-auto">
                  <table className="data">
                    <thead><tr><th>Month</th><th>{kind === "Utility" ? "Category" : "Paid to"}</th><th className="n">Total</th><th className="n">Paid</th><th className="n">Due</th><th>Status</th></tr></thead>
                    <tbody>{history.data.bills.map((b) => <tr key={b.id}><td className="whitespace-nowrap">{monthName(b.month)}</td><td>{kind === "Utility" ? b.label : b.payee}</td><td className="n">{money(b.total)}</td><td className="n">{money(b.paid)}</td><td className="n">{money(b.due)}</td><td><Badge tone={billTone[b.status]}>{b.status}</Badge></td></tr>)}</tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        )}
      </Loaded>
    </>
  );
}

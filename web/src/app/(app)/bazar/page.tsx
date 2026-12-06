"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { FileLink, MemberSelect, MonthPicker } from "@/components/inputs";
import { useMoney, useMonth, useSave, useSetup } from "@/components/providers";
import { BarList, Button, Card, Empty, IconButton, Loaded, PageHeader } from "@/components/ui";
import { api, query as url } from "@/lib/api";
import { date, num } from "@/lib/format";
import type { Bazar, BazarList } from "@/lib/types";
import { BazarForm } from "./bazar-form";

export default function BazarPage() {
  const month = useMonth();
  const money = useMoney();
  const categories = useSetup().data!.categories.filter((c) => c.group === "Bazar");
  const { remove } = useSave();
  const [form, setForm] = useState<Bazar | "new" | null>(null);
  const [filter, setFilter] = useState({ categoryId: "", memberId: "", search: "" });
  const path = url("bazar", { month, ...useDeferredValue(filter) });
  const query = useQuery({ queryKey: [path], queryFn: () => api<BazarList>(path), placeholderData: keepPreviousData });
  const set = (change: Partial<typeof filter>) => setFilter((f) => ({ ...f, ...change }));

  return (
    <>
      <PageHeader title="Bazar Management"><MonthPicker /><Button onClick={() => setForm("new")}><Plus className="size-4" aria-hidden />Add bazar</Button></PageHeader>
      {form && <BazarForm bazar={form === "new" ? undefined : form} onClose={() => setForm(null)} />}
      <div className="no-print mb-4 grid gap-2 sm:grid-cols-3">
        <input type="search" className="control" placeholder="Search item or note" aria-label="Search" value={filter.search} onChange={(e) => set({ search: e.target.value })} />
        <select className="control" aria-label="Category" value={filter.categoryId} onChange={(e) => set({ categoryId: e.target.value })}><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <MemberSelect all aria-label="Member" empty="All members" value={filter.memberId} onChange={(e) => set({ memberId: e.target.value })} />
      </div>
      <Loaded query={query} rows={7}>
        {(data) => (
          <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
            <p className="text-xl lg:hidden">Total <strong>{money(data.total)}</strong></p>
            <div className="space-y-4">
              {data.transactions.length === 0 && <Card><Empty title="No bazar found">Purchases you add for this month are listed here.</Empty></Card>}
              {data.transactions.map((t) => (
                <Card key={t.id} flush title={<span>{date(t.date, { weekday: "short", day: "numeric", month: "short" })}<span className="ml-3 font-normal text-soft">{t.purchasedBy ? `Bought by ${t.purchasedBy.name}` : ""}</span></span>}
                  action={<span className="flex items-center gap-1"><strong className="mr-1 text-lg">{money(t.total)}</strong><IconButton label="Edit bazar" onClick={() => setForm(t)}><Pencil className="size-4" /></IconButton><IconButton label="Delete bazar" onClick={() => remove(`bazar/${t.id}`, "Delete this bazar?", `${money(t.total)} goes back to the bazar fund. The record stays in the activity log.`)}><Trash2 className="size-4" /></IconButton></span>}>
                  <div className="table-wrap">
                    <table className="data">
                      <thead><tr><th>Item</th><th>Category</th><th className="n">Quantity</th><th className="n">Price</th><th className="n">Total</th></tr></thead>
                      <tbody>{t.items.map((i, n) => <tr key={n}><td>{i.name}</td><td className="text-soft">{i.category}</td><td className="n">{num(i.quantity, 3)} {i.unit}</td><td className="n">{money(i.unitPrice)}</td><td className="n">{money(i.total)}</td></tr>)}</tbody>
                    </table>
                  </div>
                  <p className="flex flex-wrap gap-x-4 border-t border-line px-5 py-2.5 text-sm text-soft"><span>Paid by {t.paidBy?.name ?? "shared fund"}, {t.paymentMethod}</span>{t.notes && <span>{t.notes}</span>}{t.receiptId && <FileLink id={t.receiptId} />}</p>
                </Card>
              ))}
            </div>
            <div className="space-y-5">
              <Card title="Total" className="max-lg:hidden"><p className="text-3xl font-semibold">{money(data.total)}</p></Card>
              {data.byCategory.length > 0 && <Card title="By category"><BarList items={data.byCategory} format={money} /></Card>}
              {data.byPayer.length > 0 && <Card title="Paid by"><BarList items={data.byPayer} format={money} /></Card>}
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}

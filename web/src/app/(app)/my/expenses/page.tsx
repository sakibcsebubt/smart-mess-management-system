"use client";

import { FileLink, MonthPicker } from "@/components/inputs";
import { useApi, useMe, useMoney, useMonth } from "@/components/providers";
import { BarList, Card, Empty, Loaded, PageHeader } from "@/components/ui";
import { date, num } from "@/lib/format";
import type { BazarList, Statement } from "@/lib/types";

export default function MyExpensesPage() {
  const me = useMe().data!;
  const month = useMonth();
  const money = useMoney();
  const statement = useApi<Statement>(`settlements/${month}/members/${me.memberId}`);
  const bazar = useApi<BazarList>(`bazar?month=${month}`);
  return (
    <>
      <PageHeader title="My Expenses"><MonthPicker /></PageHeader>
      <div className="space-y-5">
        <Loaded query={statement}>
          {({ member: m }) => (
            <Card title={`My share: ${money(m.totalPayable - m.previousBalance)}`} flush>
              {!m.charges.length ? <Empty title="No expenses this month" /> : (
                <div className="table-wrap"><table className="data"><thead><tr><th>Expense</th><th>How it is shared</th><th className="n">Whole bill</th><th className="n">My share</th></tr></thead><tbody>{m.charges.map((c, i) => <tr key={i}><td>{c.label}</td><td className="text-soft">{c.basis}</td><td className="n text-soft">{money(c.total)}</td><td className="n font-semibold">{money(c.amount)}</td></tr>)}</tbody></table></div>
              )}
            </Card>
          )}
        </Loaded>
        <Loaded query={bazar}>
          {(data) => (
            <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
              <Card title={`Mess bazar: ${money(data.total)}`} flush>
                {!data.transactions.length && <Empty title="No bazar this month" />}
                <ul className="divide-y divide-line">{data.transactions.map((t) => <li key={t.id} className="flex justify-between gap-4 px-5 py-3"><div className="min-w-0"><p>{t.items.map((i) => `${i.name} ${num(i.quantity, 3)} ${i.unit}`).join(", ")}</p><p className="flex flex-wrap gap-x-3 text-sm text-soft"><span>{date(t.date)}{t.purchasedBy && `, bought by ${t.purchasedBy.name}`}</span>{t.receiptId && <FileLink id={t.receiptId} />}</p></div><span className="font-semibold tabular-nums">{money(t.total)}</span></li>)}</ul>
              </Card>
              {data.byCategory.length > 0 && <Card title="By category"><BarList items={data.byCategory} format={money} /></Card>}
            </div>
          )}
        </Loaded>
      </div>
    </>
  );
}

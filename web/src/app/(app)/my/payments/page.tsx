"use client";

import { MonthPicker } from "@/components/inputs";
import { BalancePanel } from "@/components/panels";
import { useApi, useMe, useMonth } from "@/components/providers";
import { PaymentLines } from "@/components/statement-view";
import { Card, Loaded, PageHeader } from "@/components/ui";
import type { Statement } from "@/lib/types";

export default function MyPaymentsPage() {
  const me = useMe().data!;
  const month = useMonth();
  const query = useApi<Statement>(`settlements/${month}/members/${me.memberId}`);
  return (
    <>
      <PageHeader title="My Payments"><MonthPicker /></PageHeader>
      <Loaded query={query}>{(s) => <div className="space-y-5"><BalancePanel member={s.member} isClosed={s.isClosed} /><Card title="Payments this month" flush><PaymentLines payments={s.payments} /></Card></div>}</Loaded>
    </>
  );
}

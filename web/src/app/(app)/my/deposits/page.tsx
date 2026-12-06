"use client";

import { MonthPicker } from "@/components/inputs";
import { FundPanel } from "@/components/panels";
import { useApi, useMoney, useMonth } from "@/components/providers";
import { DepositLines } from "@/components/statement-view";
import { Card, Loaded, PageHeader, Stat, StatRow } from "@/components/ui";
import type { DepositList, FundSummary } from "@/lib/types";

export default function MyDepositsPage() {
  const month = useMonth();
  const money = useMoney();
  const fund = useApi<FundSummary>(`deposits/fund?month=${month}`);
  const list = useApi<DepositList>(`deposits?month=${month}`);
  return (
    <>
      <PageHeader title="My Bazar Deposits"><MonthPicker /></PageHeader>
      <div className="space-y-5">
        <Loaded query={fund}>
          {(f) => <><FundPanel fund={f.fund} />{f.members[0] && <StatRow><Stat label="I deposited this month" value={money(f.members[0].deposited)} /><Stat label="Used for my meals this month" value={money(f.members[0].allocated)} /><Stat label="My unused deposit" value={money(f.members[0].credit)} /></StatRow>}</>}
        </Loaded>
        <Loaded query={list}>{(data) => <Card title="My deposits" flush><DepositLines deposits={data.deposits} /></Card>}</Loaded>
      </div>
    </>
  );
}

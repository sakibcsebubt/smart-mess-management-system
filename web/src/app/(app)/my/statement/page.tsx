"use client";

import { Download } from "lucide-react";
import { MonthPicker } from "@/components/inputs";
import { useApi, useMe, useMonth } from "@/components/providers";
import { StatementView } from "@/components/statement-view";
import { Loaded, PageHeader } from "@/components/ui";
import type { Statement } from "@/lib/types";

export default function MyStatementPage() {
  const me = useMe().data!;
  const month = useMonth();
  const query = useApi<Statement>(`settlements/${month}/members/${me.memberId}`);
  return (
    <>
      <PageHeader title="Monthly Statement">
        <MonthPicker />
        <a href={`/api/reports/statement/${month}/${me.memberId}?format=pdf`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel px-4 font-medium hover:bg-sunken"><Download className="size-4" aria-hidden />PDF</a>
      </PageHeader>
      <Loaded query={query} rows={7}>{(s) => <StatementView statement={s} />}</Loaded>
    </>
  );
}

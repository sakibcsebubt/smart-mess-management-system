import { useState } from "react";
import { sharePdf } from "./api";
import { Button } from "./button";
import { useFeedback } from "./feedback";
import { LedgerCard } from "./lists";
import type { Statement } from "./types";
import { BalanceCard, ChargesCard } from "./ui";

export function StatementView({ statement: st }: { statement: Statement }) {
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  async function share() {
    setBusy(true);
    try {
      await sharePdf(`reports/statement/${st.month}/${st.member.memberId}?format=pdf`, `statement-${st.month}.pdf`);
    } catch (error) {
      toast((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <BalanceCard member={st.member} isClosed={st.isClosed} />
      <ChargesCard member={st.member} rate={st.mealRate} />
      <LedgerCard title="Payments" kind="payment" entries={st.payments} />
      <LedgerCard title="Bazar deposits" kind="deposit" entries={st.deposits} />
      <Button kind="secondary" label="Share statement as PDF" busy={busy} onPress={() => void share()} />
    </>
  );
}

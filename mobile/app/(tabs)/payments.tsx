import { LedgerCard } from "../../src/lists";
import { useApi, useMonth, useSession } from "../../src/session";
import type { Statement } from "../../src/types";
import { BalanceCard, Loaded, MonthBar, Screen } from "../../src/ui";

export default function MyPaymentsScreen() {
  const memberId = useSession().user!.memberId!;
  const month = useMonth();
  const query = useApi<Statement>(month && `settlements/${month}/members/${memberId}`);
  return <Screen queries={[query]}><MonthBar /><Loaded query={query}>{(st) => <><BalanceCard member={st.member} isClosed={st.isClosed} /><LedgerCard title="My payments" kind="payment" entries={st.payments} /></>}</Loaded></Screen>;
}

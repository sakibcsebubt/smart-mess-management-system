import { useApi, useMonth, useSession } from "../src/session";
import { StatementView } from "../src/statement";
import type { Statement } from "../src/types";
import { Empty, Loaded, MonthBar, Screen } from "../src/ui";

export default function StatementScreen() {
  const memberId = useSession().user?.memberId;
  const month = useMonth();
  const query = useApi<Statement>(month && memberId ? `settlements/${month}/members/${memberId}` : null);
  if (!memberId) return <Empty text="This account is not linked to a member." />;
  return <Screen queries={[query]}><MonthBar /><Loaded query={query}>{(st) => <StatementView statement={st} />}</Loaded></Screen>;
}

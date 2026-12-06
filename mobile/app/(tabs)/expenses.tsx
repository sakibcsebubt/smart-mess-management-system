import { date } from "../../src/format";
import { useApi, useMoney, useMonth, useSession } from "../../src/session";
import type { BazarList, Statement } from "../../src/types";
import { Card, ChargesCard, Empty, Loaded, MonthBar, Row, Screen } from "../../src/ui";

export default function MyExpensesScreen() {
  const memberId = useSession().user!.memberId!;
  const month = useMonth();
  const money = useMoney();
  const statement = useApi<Statement>(month && `settlements/${month}/members/${memberId}`);
  const bazar = useApi<BazarList>(month && `bazar?month=${month}`);
  return (
    <Screen queries={[statement, bazar]}>
      <MonthBar />
      <Loaded query={statement}>{(st) => <ChargesCard member={st.member} rate={st.mealRate} />}</Loaded>
      <Loaded query={bazar}>{(b) => <Card title={`Mess bazar: ${money(b.total)}`}>{b.transactions.map((t, i) => <Row key={t.id} first={i === 0} title={t.items.map((x) => x.name).join(", ")} note={[date(t.date), t.purchasedBy?.name].filter(Boolean).join(", ")} value={money(t.total)} />)}{!b.transactions.length && <Empty text="No bazar this month." />}</Card>}</Loaded>
    </Screen>
  );
}

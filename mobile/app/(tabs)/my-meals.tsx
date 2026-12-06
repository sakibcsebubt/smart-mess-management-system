import { num } from "../../src/format";
import { MealList } from "../../src/meal-list";
import { useApi, useMonth, useSession } from "../../src/session";
import type { MealMonth } from "../../src/types";
import { Bars, Card, Loaded, MonthBar, Screen } from "../../src/ui";

export default function MyMealsScreen() {
  const memberId = useSession().user!.memberId!;
  const month = useMonth();
  const query = useApi<MealMonth>(month && `meals/month?month=${month}`);
  return (
    <Screen queries={[query]}>
      <MonthBar />
      <Loaded query={query}>{(d) => <><MealList meals={d} memberId={memberId} />{d.members.length > 0 && <Card title={`Whole mess: ${num(d.total)} meals`}><Bars items={d.members.map((m) => ({ name: m.name, amount: m.total }))} format={num} /></Card>}</>}</Loaded>
    </Screen>
  );
}

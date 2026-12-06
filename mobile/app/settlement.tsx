import { router } from "expo-router";
import { Text } from "react-native";
import { Button } from "../src/button";
import { useFeedback } from "../src/feedback";
import { num } from "../src/format";
import { useApi, useMoney, useMonth, useSave } from "../src/session";
import { styles as s } from "../src/theme";
import type { Settlement } from "../src/types";
import { Card, Empty, Loaded, MonthBar, Notice, Row, Screen, Stats } from "../src/ui";

export default function SettlementScreen() {
  const month = useMonth();
  const money = useMoney();
  const { confirm } = useFeedback();
  const { save, busy } = useSave();
  const query = useApi<Settlement>(month && `settlements/${month}`);

  async function act(title: string, body: string, action: string, path: string, message: string, reason = false) {
    const answer = await confirm({ title, body, action, reason, danger: reason });
    if (answer) await save("POST", `settlements/${month}/${path}`, reason ? answer : undefined, message);
  }

  return (
    <Screen queries={[query]}>
      <MonthBar />
      <Loaded query={query}>
        {({ result: r, ...st }) => (
          <>
            <Text style={s.text}>{st.isClosed ? "This month is closed. These figures are final." : st.closeBlockedBy ?? "Everything is ready. Check the figures, then close the month."}</Text>
            {r.problems.map((p) => <Notice key={p} text={p} />)}
            <Stats items={[["Total expenses", money(r.totals.expenses)], ["Payments", money(r.totals.payments)], ["Outstanding", money(r.totals.outstanding), r.totals.outstanding ? "bad" : undefined], ["Paid in advance", money(r.totals.advance)], ["Bazar deposits", money(r.fund.deposited)], ["Remaining bazar", money(r.fund.remaining), r.fund.remaining < 0 ? "bad" : undefined]]} />
            <Card title={`Meal rate: ${money(Math.round(r.mealRate * 100) / 100)}`}><Row first title="Meal expenses ÷ total meals" note={`${money(r.mealExpenseTotal)} ÷ ${num(r.totalMeals)}`} />{r.mealExpenses.map((e) => <Row key={e.label} title={e.label} value={money(e.amount)} />)}</Card>
            <Card title="Member statements">{r.members.map((m, i) => <Row key={m.memberId} first={i === 0} title={m.name} note={`${num(m.meals)} meals, ${money(m.totalPayable)} payable, ${money(m.payments)} paid`} value={money(m.balance)} tone={m.balance > 0 ? "bad" : "good"} onPress={() => router.push(`/members/${m.memberId}`)} />)}{!r.members.length && <Empty text="No members in this month." />}</Card>
            {!st.isClosed && r.members.some((m) => m.depositCredit > 0 && m.mealCost > m.allocated) && <Button kind="secondary" label="Use deposits for meals" busy={busy} onPress={() => void act(`Use deposits for meals of ${r.periodLabel}?`, "Each member's unused bazar deposit pays for their meal cost, as far as it goes. The bazar fund does not change.", "Use deposits", "allocate-deposits", "Deposits used for meals")} />}
            {!st.isClosed && <Button label="Close month" busy={busy} disabled={!st.canClose} onPress={() => void act(`Close ${r.periodLabel}?`, `Nobody can change this month afterwards. Outstanding: ${money(r.totals.outstanding)}. Remaining bazar balance: ${money(r.fund.remaining)}.`, "Close month", "close", `${r.periodLabel} closed`)} />}
            {st.canReopen && <Button kind="secondary" label="Reopen month" busy={busy} onPress={() => void act(`Reopen ${r.periodLabel}?`, "The month can be changed again. This is written to the activity log.", "Reopen", "reopen", "Month reopened", true)} />}
          </>
        )}
      </Loaded>
    </Screen>
  );
}

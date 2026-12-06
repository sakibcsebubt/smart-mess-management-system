import { router } from "expo-router";
import { Text } from "react-native";
import { Button } from "../../src/button";
import { date, num } from "../../src/format";
import { useApi, useMoney, useMonth, useSession } from "../../src/session";
import { styles as s } from "../../src/theme";
import type { MemberDashboard, OwnerDashboard, RecentBazar } from "../../src/types";
import { BalanceCard, Bars, Card, Empty, FundCard, Loaded, MonthBar, Row, Screen, Stats } from "../../src/ui";

export default function Dashboard() {
  return useSession().user?.role === "Owner" ? <OwnerHome /> : <MemberHome />;
}

function OwnerHome() {
  const month = useMonth();
  const money = useMoney();
  const query = useApi<OwnerDashboard>(month && `dashboard?month=${month}`);
  return (
    <Screen queries={[query]}>
      <MonthBar />
      <Loaded query={query}>
        {(d) => (
          <>
            <FundCard fund={d.fund} />
            <Card title="Today's meals" right={<Text style={s.title}>{num(d.todayMeals)}</Text>}>
              {d.todayByType.map((t, i) => <Row key={t.name} first={i === 0} title={t.name} value={num(t.amount)} />)}
              {!d.todayByType.length && <Empty text="No meals entered for today yet." />}
            </Card>
            {!d.todayByType.length && <Button label="Enter today's meals" onPress={() => router.navigate("/meals")} />}
            <Stats items={[["Active members", String(d.activeMembers)], ["Meals this month", num(d.monthMeals)], ["Meal rate", money(Math.round(d.mealRate * 100) / 100)], ["Payments", money(d.payments)], ["Total expenses", money(d.totalExpenses)], ["Outstanding", money(d.outstanding), d.outstanding > 0 ? "bad" : undefined]]} />
            {d.expenseBreakdown.length > 0 && <Card title="Where the money went"><Bars items={d.expenseBreakdown} format={money} /></Card>}
            <Card title="Member balances">
              {d.balances.map((b, i) => <Row key={b.memberId} first={i === 0} title={b.name} note={`${money(b.payable)} payable, ${money(b.paid)} paid`} value={money(b.balance)} tone={b.balance > 0 ? "bad" : "good"} onPress={() => router.push(`/members/${b.memberId}`)} />)}
              {!d.balances.length && <Empty text="Add members to get started." />}
            </Card>
            {d.mealsByMember.length > 0 && <Card title="Meals by member"><Bars items={d.mealsByMember} format={num} /></Card>}
            <RecentBazarCard items={d.recentBazar} />
            <Card title="Recent activity">{d.recentActivity.map((a, i) => <Row key={a.id} first={i === 0} title={a.summary} note={a.userName} />)}{!d.recentActivity.length && <Empty text="Nothing recorded yet." />}</Card>
          </>
        )}
      </Loaded>
    </Screen>
  );
}

function MemberHome() {
  const month = useMonth();
  const money = useMoney();
  const query = useApi<MemberDashboard>(month && `dashboard/me?month=${month}`);
  return (
    <Screen queries={[query]}>
      <MonthBar />
      <Loaded query={query}>
        {({ statement: st, fund, todayMeals, recentBazar }) => (
          <>
            <BalanceCard member={st.member} isClosed={st.isClosed} />
            <Stats items={[["My meals today", num(todayMeals)], ["My meals", num(st.member.meals)], ["Meal rate", money(Math.round(st.mealRate * 100) / 100)], ["My meal cost", money(st.member.mealCost)], ["House rent", money(st.member.rent)], ["Khala bill", money(st.member.khala)], ["Utilities, other", money(st.member.utility + st.member.other)], ["Unused deposit", money(st.member.depositCredit)]]} />
            <FundCard fund={fund} />
            <Button kind="secondary" label="Open monthly statement" onPress={() => router.push("/statement")} />
            <RecentBazarCard items={recentBazar} />
          </>
        )}
      </Loaded>
    </Screen>
  );
}

function RecentBazarCard({ items }: { items: RecentBazar[] }) {
  const money = useMoney();
  return <Card title="Recent bazar">{items.map((b, i) => <Row key={b.id} first={i === 0} title={b.items} note={[date(b.date), b.purchasedBy].filter(Boolean).join(", ")} value={money(b.total)} />)}{!items.length && <Empty text="No purchases yet." />}</Card>;
}

import { router, Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Button } from "../../src/button";
import { date, monthName } from "../../src/format";
import { useApi, useMoney, useMonth, useSave } from "../../src/session";
import type { Bill, BillKind, BillList } from "../../src/types";
import { Badge, billTone, Card, Empty, IconButton, Loaded, MonthBar, Row, Screen, Stats } from "../../src/ui";

const titles = { Rent: "House rent", Khala: "Khala bill", Utility: "Utility & expenses" };
const open = (path: "/bill-form" | "/pay-bill", kind: string, bill?: Bill) => router.push({ pathname: path, params: { kind, ...(bill && { entry: JSON.stringify(bill) }) } });

export default function BillsScreen() {
  const kind = useLocalSearchParams<{ kind: string }>().kind as BillKind;
  const month = useMonth();
  const money = useMoney();
  const { remove } = useSave();
  const query = useApi<BillList>(month && `bills?kind=${kind}&month=${month}`);
  return (
    <Screen queries={[query]} footer={(kind !== "Rent" || query.data?.bills.length === 0) && <Button label={{ Rent: "Add rent", Khala: "Add salary", Utility: "Add expense" }[kind]} onPress={() => open("/bill-form", kind)} />}>
      <Stack.Screen options={{ title: titles[kind] }} />
      <MonthBar />
      <Loaded query={query}>
        {(d) => (
          <>
            <Stats items={[["Total", money(d.total)], ["Paid out", money(d.paid)], ["Still to pay out", money(d.due), d.due ? "bad" : undefined], ["Earlier unpaid", money(d.earlierDue), d.earlierDue ? "bad" : undefined]]} />
            {d.earlier.length > 0 && <Card title="Unpaid from earlier months">{d.earlier.map((b, i) => <Row key={b.id} first={i === 0} title={b.label} note={monthName(b.month)} value={money(b.due)} tone="bad" onPress={() => open("/pay-bill", kind, b)} />)}</Card>}
            {!d.bills.length && <Empty text="Nothing recorded for this month yet." />}
            {d.bills.map((b) => (
              <Card key={b.id} title={`${b.label}: ${money(b.total)}`} right={<Badge text={b.status} tone={billTone[b.status]} />}>
                {b.inMealRate && <Row first title="Included in the meal rate" />}
                {b.shares.map((x, i) => <Row key={x.memberId} first={i === 0} title={x.name} note={x.basis} value={money(x.amount)} />)}
                {b.payouts.map((p) => <View key={p.id} style={{ flexDirection: "row", alignItems: "center" }}><View style={{ flex: 1 }}><Row title="Paid out" note={[date(p.date), p.paymentMethod, p.notes].filter(Boolean).join(", ")} value={money(p.amount)} /></View><IconButton name="trash-outline" label="Delete this payment" onPress={() => void remove(`bills/payouts/${p.id}`, "Delete this payment?", `${money(p.amount)} will count as unpaid again.`)} /></View>)}
                {!!(b.payee || b.notes || b.dueDate) && <Row title={b.payee || "Details"} note={[b.dueDate && `Due ${date(b.dueDate)}`, b.notes].filter(Boolean).join(", ")} />}
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4, padding: 10 }}>
                  <IconButton name="create-outline" label="Edit" onPress={() => open("/bill-form", kind, b)} />
                  <IconButton name="trash-outline" label="Delete" onPress={() => void remove(`bills/${b.id}`, `Delete this ${b.label.toLowerCase()}?`, "It will no longer be shared between members.")} />
                  {b.due > 0 && <Button small label="Record payment" onPress={() => open("/pay-bill", kind, b)} />}
                </View>
              </Card>
            ))}
          </>
        )}
      </Loaded>
    </Screen>
  );
}

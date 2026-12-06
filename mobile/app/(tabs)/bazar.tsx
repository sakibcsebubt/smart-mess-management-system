import { router } from "expo-router";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Button } from "../../src/button";
import { date, num } from "../../src/format";
import { useApi, useMoney, useMonth, useSave } from "../../src/session";
import { colors, styles as s } from "../../src/theme";
import type { BazarList } from "../../src/types";
import { Bars, Card, Empty, IconButton, Loaded, MonthBar, Row, Screen } from "../../src/ui";

export default function BazarScreen() {
  const month = useMonth();
  const money = useMoney();
  const { remove } = useSave();
  const [search, setSearch] = useState("");
  const query = useApi<BazarList>(month && `bazar?month=${month}`);
  return (
    <Screen queries={[query]} footer={<Button label="Add bazar" onPress={() => router.push("/bazar-form")} />}>
      <MonthBar />
      <TextInput accessibilityLabel="Search items" placeholder="Search items" placeholderTextColor={colors.soft} style={s.input} value={search} onChangeText={setSearch} />
      <Loaded query={query}>
        {(data) => {
          const list = data.transactions.filter((t) => `${t.items.map((i) => i.name).join(" ")} ${t.notes ?? ""} ${t.purchasedBy?.name ?? ""}`.toLowerCase().includes(search.trim().toLowerCase()));
          return (
            <>
              <View style={s.row}><Text style={s.text}>Spent this month</Text><Text style={s.title}>{money(data.total)}</Text></View>
              {!list.length && <Empty text="No bazar found." />}
              {list.map((t) => (
                <Card key={t.id} title={`${date(t.date, { weekday: "short", day: "numeric", month: "short" })}: ${money(t.total)}`}
                  right={<View style={{ flexDirection: "row" }}><IconButton name="create-outline" label="Edit bazar" onPress={() => router.push({ pathname: "/bazar-form", params: { entry: JSON.stringify(t) } })} /><IconButton name="trash-outline" label="Delete bazar" onPress={() => void remove(`bazar/${t.id}`, "Delete this bazar?", `${money(t.total)} goes back to the bazar fund.`)} /></View>}>
                  {t.items.map((i, n) => <Row key={n} first={n === 0} title={i.name} note={`${num(i.quantity, 3)} ${i.unit} × ${money(i.unitPrice)}`} value={money(i.total)} />)}
                  <Row title={`Paid by ${t.paidBy?.name ?? "shared fund"}`} note={[t.purchasedBy && `Bought by ${t.purchasedBy.name}`, t.paymentMethod, t.notes].filter(Boolean).join(", ")} />
                </Card>
              ))}
              {data.byCategory.length > 0 && <Card title="By category"><Bars items={data.byCategory} format={money} /></Card>}
            </>
          );
        }}
      </Loaded>
    </Screen>
  );
}

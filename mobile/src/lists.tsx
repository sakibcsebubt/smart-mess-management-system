import { router } from "expo-router";
import { View } from "react-native";
import { date, paymentTypes } from "./format";
import { useMoney, useSave, useSession } from "./session";
import { styles as s } from "./theme";
import type { Deposit, Payment } from "./types";
import { Card, Empty, IconButton, Row } from "./ui";

/** Deposits or payments. The owner also gets edit and delete. */
export function LedgerCard({ title, kind, entries, names }: { title: string; kind: "deposit" | "payment"; entries: (Deposit | Payment)[]; names?: boolean }) {
  const owner = useSession().user?.role === "Owner";
  const money = useMoney();
  const { remove } = useSave();
  return (
    <Card title={title}>
      {!entries.length && <Empty text={kind === "deposit" ? "No deposits this month." : "No payments this month."} />}
      {entries.map((e, i) => {
        const out = "kind" in e ? e.kind === "Withdrawal" : e.type === "Refund";
        const type = "kind" in e ? (out ? "Returned to member" : "Deposit") : paymentTypes[e.type];
        const note = [names && type, date(e.date), e.paymentMethod, e.description].filter(Boolean).join(", ");
        return (
          <View key={e.id} style={[s.row, { gap: 0 }]}>
            <View style={{ flex: 1 }}><Row first={i === 0} title={names ? e.member : type} note={note} value={money(out ? -e.amount : e.amount)} /></View>
            {owner && names && <><IconButton name="create-outline" label={`Edit entry of ${e.member}`} onPress={() => router.push({ pathname: "/money-form", params: { kind, entry: JSON.stringify(e) } })} /><IconButton name="trash-outline" label={`Delete entry of ${e.member}`} onPress={() => void remove(`${kind}s/${e.id}`, `Delete this ${kind}?`, `${money(e.amount)} of ${e.member} will no longer count.`)} /></>}
          </View>
        );
      })}
    </Card>
  );
}

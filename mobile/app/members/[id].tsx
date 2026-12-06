import { router, Stack, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { Button } from "../../src/button";
import { useFeedback } from "../../src/feedback";
import { date } from "../../src/format";
import { MealList } from "../../src/meal-list";
import { useApi, useMonth, useSave } from "../../src/session";
import { StatementView } from "../../src/statement";
import type { MealMonth, Member, Statement } from "../../src/types";
import { Card, Loaded, MonthBar, Row, Screen } from "../../src/ui";

export default function MemberScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const month = useMonth();
  const { confirm } = useFeedback();
  const { save, busy } = useSave();
  const member = useApi<Member>(`members/${id}`);
  const statement = useApi<Statement>(month && `settlements/${month}/members/${id}`);
  const meals = useApi<MealMonth>(month && `meals/month?month=${month}&memberId=${id}`);

  async function deactivate(m: Member) {
    const last = m.leavingDate ? `Last day: ${date(m.leavingDate)}.` : "Today counts as the last day. To use another day, set the leaving date with Edit first.";
    const answer = await confirm({ title: `Deactivate ${m.fullName}?`, body: `The login stops working. All records and the balance stay. ${last}`, action: "Deactivate", danger: true, reason: true });
    if (answer) await save("POST", `members/${id}/deactivate`, answer, "Member deactivated");
  }

  return (
    <Screen queries={[member, statement, meals]}>
      <Loaded query={member}>
        {(m) => (
          <>
            <Stack.Screen options={{ title: m.fullName }} />
            <Card><Row first title={m.phone} note={[m.email, m.address].filter(Boolean).join(", ")} /><Row title={`Joined ${date(m.joiningDate)}`} note={[m.leavingDate && `Last day ${date(m.leavingDate)}`, m.username && `Signs in as ${m.username}`].filter(Boolean).join(". ")} /></Card>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}><Button small kind="secondary" label="Edit" onPress={() => router.push({ pathname: "/member-form", params: { entry: JSON.stringify(m) } })} /></View>
              <View style={{ flex: 1 }}>{m.isActive ? <Button small kind="secondary" label="Deactivate" busy={busy} onPress={() => void deactivate(m)} /> : <Button small kind="secondary" label="Activate" busy={busy} onPress={() => void save("POST", `members/${id}/activate`, {}, "Member activated")} />}</View>
            </View>
            <Button label="Record payment" onPress={() => router.push({ pathname: "/money-form", params: { kind: "payment", memberId: id } })} />
          </>
        )}
      </Loaded>
      <MonthBar />
      <Loaded query={statement}>{(st) => <StatementView statement={st} />}</Loaded>
      <Loaded query={meals}>{(d) => <MealList meals={d} memberId={Number(id)} />}</Loaded>
    </Screen>
  );
}

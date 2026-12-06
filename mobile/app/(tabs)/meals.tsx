import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../../src/button";
import { DateField } from "../../src/fields";
import { addDays, dayName, num } from "../../src/format";
import { useApi, useSave, useSetup } from "../../src/session";
import { colors, styles as s } from "../../src/theme";
import type { MealDay, MealEntry } from "../../src/types";
import { Badge, Empty, IconButton, Loaded, Notice, Screen } from "../../src/ui";

const key = (member: number, type: number) => `${member}-${type}`;
const toMap = (entries: MealEntry[]) => Object.fromEntries(entries.map((e) => [key(e.memberId, e.mealTypeId), e.quantity]));

export default function MealsScreen() {
  const today = useSetup().data?.today;
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? today ?? null;
  const valid = day && /^\d{4}-\d\d-\d\d$/.test(day) ? day : null;
  const query = useApi<MealDay>(valid && `meals/day?date=${valid}`);
  const picker = day && today && (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 4 }}>
      <IconButton name="chevron-back" label="Previous day" onPress={() => setPicked(addDays(day, -1))} />
      <View style={{ flex: 1 }}><DateField label={valid ? dayName(valid) : "Date"} value={day} max={addDays(today, 1)} onChange={setPicked} /></View>
      <IconButton name="chevron-forward" label="Next day" disabled={day > today} onPress={() => setPicked(addDays(day, 1))} />
    </View>
  );
  if (!query.data) return <Screen>{picker}<Loaded query={query}>{() => null}</Loaded></Screen>;
  return <Sheet key={`${query.data.date}-${query.data.isSaved}`} day={query.data} picker={picker} query={query} />;
}

function Sheet({ day, picker, query }: { day: MealDay; picker: React.ReactNode; query: { refetch: () => Promise<any> } }) {
  const { save, busy } = useSave();
  const [values, setValues] = useState<Record<string, number>>(() => toMap(day.entries));
  const value = (m: number, t: number) => values[key(m, t)] ?? 0;
  const set = (m: number, t: number, q: number) => setValues((v) => ({ ...v, [key(m, t)]: Math.min(20, Math.max(0, q)) }));
  const saved = toMap(day.entries);
  const changed = day.members.some((m) => day.mealTypes.some((t) => value(m.id, t.id) !== (saved[key(m.id, t.id)] ?? 0)));
  const total = day.members.reduce((x, m) => x + day.mealTypes.reduce((y, t) => y + value(m.id, t.id), 0), 0);
  const submit = () => save("PUT", "meals/day", { date: day.date, entries: day.members.flatMap((m) => day.mealTypes.map((t) => ({ memberId: m.id, mealTypeId: t.id, quantity: value(m.id, t.id) }))) }, "Meals saved");

  return (
    <Screen queries={[query as never]} footer={!day.isLocked && day.members.length > 0 && (
      <View style={s.row}><Text style={s.text}>Total <Text style={s.title}>{num(total)}</Text></Text><View style={{ flex: 1, maxWidth: 220 }}><Button label="Save meals" busy={busy} disabled={day.isSaved && !changed} onPress={() => void submit()} /></View></View>
    )}>
      {picker}
      <View style={s.row}>
        <Badge text={day.isSaved ? (changed ? "Changed, not saved" : "Saved") : "Not entered"} tone={day.isSaved && !changed ? "good" : "warn"} />
        {!day.isLocked && <Button small kind="secondary" label="Copy previous day" disabled={!day.previous.length} onPress={() => setValues(toMap(day.previous))} />}
      </View>
      {day.isLocked && <Notice text="This month is closed." />}
      {!day.members.length && <Empty text="Nobody lived here on this date." />}
      {day.members.map((m) => (
        <View key={m.id} style={local.card}>
          <View style={s.row}><Text style={s.strong}>{m.name}</Text><Text style={s.strong}>{num(day.mealTypes.reduce((x, t) => x + value(m.id, t.id), 0))}</Text></View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {day.mealTypes.map((t) => {
              const v = value(m.id, t.id);
              return (
                <View key={t.id} style={local.meal}>
                  <Text style={[s.small, { textAlign: "center" }]}>{t.name}</Text>
                  <View style={local.stepper}>
                    <Step sign="−" label={`Less ${t.name} for ${m.name}`} disabled={day.isLocked || v <= 0} onPress={() => set(m.id, t.id, v - 0.5)} />
                    <Text style={[s.strong, { minWidth: 26, textAlign: "center" }, !v && { color: colors.soft }]}>{num(v)}</Text>
                    <Step sign="+" label={`More ${t.name} for ${m.name}`} disabled={day.isLocked} onPress={() => set(m.id, t.id, v + (v === 0 ? 1 : 0.5))} />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </Screen>
  );
}

const Step = ({ sign, label, onPress, disabled }: { sign: string; label: string; onPress: () => void; disabled: boolean }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [local.step, { opacity: disabled ? 0.25 : pressed ? 0.5 : 1 }]}><Text style={{ fontSize: 22, color: colors.brand }}>{sign}</Text></Pressable>
);

const local = StyleSheet.create({
  card: { backgroundColor: colors.panel, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 8 },
  meal: { flexGrow: 1, flexBasis: "30%", gap: 4 },
  stepper: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderColor: colors.line, borderRadius: 12 },
  step: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
});

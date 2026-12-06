import Ionicons from "@expo/vector-icons/Ionicons";
import type { UseQueryResult } from "@tanstack/react-query";
import { useState, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "./button";
import { addMonths, monthName, num } from "./format";
import { useMoney, useMonth, useSession, useSetup } from "./session";
import { colors, styles as s } from "./theme";
import type { Fund, MemberSettlement } from "./types";

export type IconName = ComponentProps<typeof Ionicons>["name"];

/** A scrolling page with pull-to-refresh. `footer` stays above the bottom edge. */
export function Screen({ queries = [], children, footer }: { queries?: Pick<UseQueryResult, "refetch">[]; children: ReactNode; footer?: ReactNode }) {
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();
  const refresh = async () => { setRefreshing(true); await Promise.all(queries.map((q) => q.refetch())); setRefreshing(false); };
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: footer ? 16 : insets.bottom + 24 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        refreshControl={queries.length ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.brand} colors={[colors.brand]} /> : undefined}>
        {children}
      </ScrollView>
      {footer && <View style={[local.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>{footer}</View>}
    </View>
  );
}

export function Loaded<T>({ query, children }: { query: UseQueryResult<T, Error>; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (!query.error) return <ActivityIndicator style={{ padding: 40 }} size="large" color={colors.brand} accessibilityLabel="Loading" />;
  return <Card><View style={{ padding: 20, gap: 14 }}><Text style={s.text} accessibilityRole="alert">{query.error.message}</Text><Button kind="secondary" label="Try again" onPress={() => void query.refetch()} /></View></Card>;
}

export function Card({ title, right, children }: { title?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={local.card}>
      {title && <View style={[s.row, local.cardHead]}><Text style={[s.strong, { flexShrink: 1 }]} accessibilityRole="header">{title}</Text>{right}</View>}
      {children}
    </View>
  );
}

export function Row({ title, note, value, tone, onPress, icon, first }: { title: string; note?: string | null; value?: string; tone?: "good" | "bad"; onPress?: () => void; icon?: IconName; first?: boolean }) {
  const body = (
    <View style={[s.row, local.row, first && { borderTopWidth: 0 }]}>
      {icon && <Ionicons name={icon} size={22} color={colors.brand} />}
      <View style={{ flex: 1 }}><Text style={s.text}>{title}</Text>{!!note && <Text style={s.small}>{note}</Text>}</View>
      {value !== undefined && <Text style={[s.strong, tone && { color: colors[tone] }]}>{value}</Text>}
      {onPress && <Ionicons name="chevron-forward" size={18} color={colors.soft} />}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={[title, note, value].filter(Boolean).join(", ")} onPress={onPress} style={({ pressed }) => pressed && { backgroundColor: colors.sunken }}>{body}</Pressable> : body;
}

export const Empty = ({ text }: { text: string }) => <Text style={[s.text, { color: colors.soft, textAlign: "center", padding: 28 }]}>{text}</Text>;

export function Badge({ text, tone }: { text: string; tone: "good" | "bad" | "warn" }) {
  const back = { good: colors.brandTint, bad: colors.badTint, warn: colors.warnTint }[tone];
  return <Text style={[local.badge, { backgroundColor: back, color: colors[tone] }]}>{text}</Text>;
}
export const billTone = { Paid: "good", Partial: "warn", Unpaid: "bad" } as const;
export const Notice = ({ text }: { text: string }) => <View style={local.notice}><Ionicons name="alert-circle-outline" size={20} color={colors.warn} /><Text style={[s.text, { color: colors.warn, flex: 1 }]}>{text}</Text></View>;

export function Stats({ items }: { items: [label: string, value: string, tone?: "bad"][] }) {
  return <View style={[local.card, { flexDirection: "row", flexWrap: "wrap", paddingVertical: 6 }]}>{items.map(([label, value, tone]) => <View key={label} style={local.stat}><Text style={s.small}>{label}</Text><Text style={[s.title, tone && { color: colors[tone] }]}>{value}</Text></View>)}</View>;
}

export function Bars({ items, format }: { items: { name: string; amount: number }[]; format: (v: number) => string }) {
  const max = Math.max(...items.map((i) => i.amount), 1);
  return <View style={{ padding: 16, gap: 12 }}>{items.map((i) => <View key={i.name} style={{ gap: 5 }}><View style={s.row}><Text style={[s.text, { flex: 1 }]} numberOfLines={1}>{i.name}</Text><Text style={s.strong}>{format(i.amount)}</Text></View><View style={{ height: 8, backgroundColor: colors.canvas }}><View style={{ height: 8, width: `${Math.max(0, (i.amount / max) * 100)}%`, backgroundColor: colors.bar, borderTopRightRadius: 4, borderBottomRightRadius: 4 }} /></View></View>)}</View>;
}

export function IconButton({ name, label, onPress, disabled }: { name: IconName; label: string; onPress: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={4} style={({ pressed }) => [local.icon, { opacity: disabled ? 0.3 : pressed ? 0.6 : 1 }]}><Ionicons name={name} size={22} color={colors.brand} /></Pressable>;
}

export function MonthBar() {
  const { setMonth } = useSession();
  const month = useMonth();
  const current = useSetup().data?.currentMonth;
  if (!month || !current) return null;
  return <View style={[local.card, s.row, { paddingHorizontal: 4 }]}><IconButton name="chevron-back" label="Previous month" onPress={() => setMonth(addMonths(month, -1))} /><Text style={s.strong}>{monthName(month)}</Text><IconButton name="chevron-forward" label="Next month" disabled={month >= addMonths(current, 1)} onPress={() => setMonth(addMonths(month, 1))} /></View>;
}

export function FundCard({ fund }: { fund: Fund }) {
  const money = useMoney();
  const available = fund.opening + fund.deposited - fund.withdrawn;
  const used = available > 0 ? Math.min((fund.spent / available) * 100, 100) : fund.spent > 0 ? 100 : 0;
  const parts = ([["Last month", fund.opening], ["Deposited", fund.deposited], ["Returned", fund.withdrawn], ["Spent", fund.spent]] as const).filter(([label, v]) => v || label === "Deposited" || label === "Spent");
  return (
    <View style={local.fund}>
      <Text style={local.fundText}>{fund.remaining < 0 ? "Bazar fund is overspent by" : "Remaining bazar balance"}</Text>
      <Text style={local.hero} adjustsFontSizeToFit numberOfLines={1}>{money(Math.abs(fund.remaining))}</Text>
      <View style={local.track}><View style={{ height: 8, width: `${used}%`, backgroundColor: colors.accent, borderRadius: 4 }} /></View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 20, marginTop: 14 }}>{parts.map(([label, v]) => <View key={label}><Text style={local.fundText}>{label}</Text><Text style={{ color: "#fff", fontSize: 17, fontWeight: "600" }}>{money(v)}</Text></View>)}</View>
    </View>
  );
}

export function BalanceCard({ member: m, isClosed }: { member: MemberSettlement; isClosed: boolean }) {
  const money = useMoney();
  return (
    <View style={[local.card, { padding: 18 }]}>
      <Text style={[s.text, { color: colors.soft }]}>{m.balance > 0 ? "Still to pay" : m.balance < 0 ? "Paid in advance" : "Balance"}</Text>
      <Text style={[local.hero, { color: m.balance > 0 ? colors.bad : colors.good }]} adjustsFontSizeToFit numberOfLines={1}>{money(Math.abs(m.balance))}</Text>
      <Text style={s.small}>{money(m.totalPayable)} payable, {money(m.payments)} paid. {isClosed ? "This month is final." : "Not final until the month is closed."}</Text>
    </View>
  );
}

export function ChargesCard({ member: m, rate }: { member: MemberSettlement; rate: number }) {
  const money = useMoney();
  return (
    <Card title="Expenses" right={<Text style={s.strong}>{money(m.totalPayable - m.previousBalance)}</Text>}>
      {m.charges.map((c, i) => <Row key={i} first={i === 0} title={c.label} note={`${c.basis}${c.kind === "Meal" ? ` at ${num(rate)}` : ""}, bill ${money(c.total)}`} value={money(c.amount)} />)}
      {!m.charges.length && <Empty text="No expenses this month." />}
      {m.previousBalance !== 0 && <Row title="Previous balance" note={m.previousBalance > 0 ? "Due" : "Advance"} value={money(m.previousBalance)} />}
    </Card>
  );
}

const local = StyleSheet.create({
  card: { backgroundColor: colors.panel, borderRadius: 16, borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  cardHead: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line, minHeight: 50 },
  row: { paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line, minHeight: 52 },
  badge: { fontSize: 13, fontWeight: "600", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: "hidden" },
  notice: { flexDirection: "row", gap: 10, backgroundColor: colors.warnTint, borderRadius: 12, padding: 14 },
  stat: { width: "50%", paddingHorizontal: 16, paddingVertical: 9 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  footer: { borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.panel, paddingHorizontal: 16, paddingTop: 12 },
  fund: { backgroundColor: colors.deep, borderRadius: 16, padding: 18 },
  fundText: { color: colors.deepSoft, fontSize: 14 },
  hero: { color: "#fff", fontSize: 42, fontWeight: "700", marginVertical: 4 },
  track: { height: 8, backgroundColor: colors.deepLine, borderRadius: 4, marginTop: 8, overflow: "hidden" },
});

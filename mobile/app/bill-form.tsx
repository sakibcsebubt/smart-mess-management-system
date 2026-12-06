import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Button } from "../src/button";
import { AmountInput, DateField, Input, PhotoField, Select } from "../src/fields";
import { monthName, shareRules } from "../src/format";
import { useApi, useMembers, useMoney, useMonth, useSave, useSetup } from "../src/session";
import { colors, styles as s } from "../src/theme";
import type { Bill, BillKind, BillList, Setup, ShareRule } from "../src/types";
import { Card, Loaded, Screen } from "../src/ui";

/** New rent and salary records start from the latest one. */
export default function BillFormScreen() {
  const params = useLocalSearchParams<{ kind: string; entry?: string }>();
  const kind = params.kind as BillKind;
  const bill = params.entry ? (JSON.parse(params.entry) as Bill) : undefined;
  const history = useApi<BillList>(`bills?kind=${kind}`);
  const setup = useSetup();
  const month = useMonth();
  return <Loaded query={setup}>{(data) => <Loaded query={history}>{(h) => <Form setup={data} kind={kind} month={bill?.month ?? month!} bill={bill} last={kind === "Utility" ? undefined : h.bills[0]} />}</Loaded>}</Loaded>;
}

function Form({ setup, kind, month, bill, last }: { setup: Setup; kind: BillKind; month: string; bill?: Bill; last?: Bill }) {
  const money = useMoney();
  const { save, busy } = useSave();
  const members = useMembers().data ?? [];
  const from = bill ?? last;
  const { rentShareRule, khalaShareRule, utilityShareRule } = setup.settings;
  const [form, setForm] = useState({
    baseAmount: from ? String(from.baseAmount) : "", additionalAmount: bill?.additionalAmount ? String(bill.additionalAmount) : "", payee: from?.payee ?? "",
    categoryId: bill?.categoryId ? String(bill.categoryId) : "", date: bill?.date ?? setup.today, dueDate: bill?.dueDate ?? "", notes: bill?.notes ?? "", receiptId: bill?.receiptId ?? null,
    shareRule: bill?.shareRule ?? { Rent: rentShareRule, Khala: khalaShareRule, Utility: utilityShareRule }[kind],
  });
  const [shares, setShares] = useState<Record<number, string>>(Object.fromEntries((bill?.shares ?? []).map((x) => [x.memberId, String(x.amount)])));
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const total = Math.round((Number(form.baseAmount) + Number(form.additionalAmount)) * 100) / 100 || 0;
  const shared = Math.round(Object.values(shares).reduce((x, v) => x + Number(v), 0) * 100) / 100;
  const people = members.filter((m) => (m.joiningDate.slice(0, 7) <= month && (!m.leavingDate || m.leavingDate.slice(0, 7) >= month)) || shares[m.id]);
  const custom = form.shareRule === "Custom";

  async function submit() {
    const body = {
      ...form, kind, month, baseAmount: Number(form.baseAmount), additionalAmount: Number(form.additionalAmount), categoryId: Number(form.categoryId) || null, dueDate: form.dueDate || null,
      shares: custom ? Object.entries(shares).map(([id, v]) => ({ memberId: Number(id), amount: Number(v) })) : null,
    };
    if (await (bill ? save("PUT", `bills/${bill.id}`, body) : save("POST", "bills", body, "Added"))) router.back();
  }
  function splitEqually() {
    const cents = Math.round(total * 100);
    const each = Math.floor(cents / people.length);
    setShares(Object.fromEntries(people.map((m, i) => [m.id, String((each + (i < cents - each * people.length ? 1 : 0)) / 100)])));
  }

  const ready = Number(form.baseAmount) > 0 && (kind !== "Utility" || form.categoryId) && (kind !== "Khala" || form.payee.trim()) && (!custom || shared === total);
  return (
    <Screen footer={<Button label="Save" busy={busy} disabled={!ready} onPress={() => void submit()} />}>
      <Stack.Screen options={{ title: `${{ Rent: "House rent", Khala: "Khala salary", Utility: "Expense" }[kind]}, ${monthName(month)}` }} />
      {kind === "Utility" ? <Select label="Category" placeholder="Choose a category" value={form.categoryId} onChange={(categoryId) => set({ categoryId })} options={setup.categories.filter((c) => c.group !== "Bazar" && (c.isActive || c.id === bill?.categoryId)).map((c) => ({ value: String(c.id), label: c.name }))} />
        : <Input label={kind === "Khala" ? "Khala's name" : "Landlord (optional)"} value={form.payee} onChangeText={(payee) => set({ payee })} maxLength={100} />}
      <AmountInput label={{ Rent: "Monthly rent", Khala: "Monthly salary", Utility: "Amount" }[kind]} value={form.baseAmount} onChangeText={(baseAmount) => set({ baseAmount })} />
      {kind === "Rent" && <AmountInput label="Additional charges (optional)" value={form.additionalAmount} onChangeText={(additionalAmount) => set({ additionalAmount })} />}
      <DateField label="Date" value={form.date} onChange={(date) => set({ date })} />
      <DateField label="Due date (optional)" value={form.dueDate} onChange={(dueDate) => set({ dueDate })} />
      <Select label="Sharing" hint={form.shareRule === "ByDays" ? "Equal for everyone who stays the whole month." : undefined} value={form.shareRule} onChange={(v) => set({ shareRule: v as ShareRule })} options={Object.entries(shareRules).map(([value, label]) => ({ value, label }))} />
      {custom && (
        <Card title="Share of each member" right={<Button small kind="secondary" label="Split equally" disabled={!total || !people.length} onPress={splitEqually} />}>
          <View style={{ padding: 14, gap: 12 }}>
            {people.map((m) => <AmountInput key={m.id} label={m.fullName} value={shares[m.id] ?? ""} onChangeText={(v) => setShares((x) => ({ ...x, [m.id]: v }))} />)}
            <Text style={[s.strong, { color: shared === total ? colors.good : colors.bad }]}>{shared === total ? "Adds up" : `${money(Math.abs(total - shared))} ${shared < total ? "left to share" : "too much"}`}</Text>
          </View>
        </Card>
      )}
      <Input label="Notes (optional)" value={form.notes} onChangeText={(notes) => set({ notes })} maxLength={300} />
      <PhotoField label="Receipt (optional)" value={form.receiptId} onChange={(receiptId) => set({ receiptId })} />
    </Screen>
  );
}

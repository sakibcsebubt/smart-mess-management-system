import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Button } from "../src/button";
import { AmountInput, DateField, Input, MemberField, MethodField, PhotoField, Select } from "../src/fields";
import { useMoney, useSave, useSetup } from "../src/session";
import { styles as s } from "../src/theme";
import type { Bazar, Setup } from "../src/types";
import { Card, IconButton, Loaded, Screen } from "../src/ui";

export default function BazarFormScreen() {
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  return <Loaded query={useSetup()}>{(setup) => <Form setup={setup} entry={entry ? (JSON.parse(entry) as Bazar) : undefined} />}</Loaded>;
}

interface Line { name: string; categoryId: number; quantity: string; unit: string; unitPrice: string }
const units = ["KG", "Gram", "Litre", "Piece", "Dozen", "Packet", "Bundle"];
const total = (l: Line) => Math.round(Number(l.quantity) * Number(l.unitPrice) * 100 + 1e-6) / 100 || 0;

function Form({ setup, entry }: { setup: Setup; entry?: Bazar }) {
  const money = useMoney();
  const { save, busy } = useSave();
  const categories = setup.categories.filter((c) => c.group === "Bazar" && (c.isActive || entry?.items.some((i) => i.categoryId === c.id)));
  const blank: Line = { name: "", categoryId: categories[0]?.id ?? 0, quantity: "1", unit: "KG", unitPrice: "" };
  const [form, setForm] = useState({
    date: entry?.date ?? setup.today, purchasedById: entry?.purchasedBy?.id ?? null, paidById: entry?.paidBy?.id ?? null,
    paymentMethod: entry?.paymentMethod ?? setup.settings.paymentMethods[0], notes: entry?.notes ?? "", receiptId: entry?.receiptId ?? null,
  });
  const [lines, setLines] = useState<Line[]>(entry?.items.map((i) => ({ ...i, quantity: String(i.quantity), unitPrice: String(i.unitPrice) })) ?? [blank]);
  const update = (index: number, change: Partial<Line>) => setLines((list) => list.map((l, i) => (i === index ? { ...l, ...change } : l)));
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));

  async function submit() {
    const body = { ...form, items: lines.map((l) => ({ name: l.name, categoryId: l.categoryId, unit: l.unit, quantity: Number(l.quantity), unitPrice: Number(l.unitPrice) })) };
    if (await (entry ? save("PUT", `bazar/${entry.id}`, body) : save("POST", "bazar", body, "Bazar added"))) router.back();
  }

  return (
    <Screen footer={<View style={s.row}><Text style={s.text}>Total <Text style={s.title}>{money(lines.reduce((x, l) => x + total(l), 0))}</Text></Text><View style={{ flex: 1, maxWidth: 200 }}><Button label="Save" busy={busy} disabled={lines.some((l) => !l.name.trim() || total(l) <= 0)} onPress={() => void submit()} /></View></View>}>
      <DateField label="Date" value={form.date} max={setup.today} onChange={(date) => set({ date })} />
      {lines.map((l, i) => (
        <Card key={i} title={`Item ${i + 1}: ${money(total(l))}`} right={lines.length > 1 && <IconButton name="trash-outline" label={`Remove item ${i + 1}`} onPress={() => setLines((list) => list.filter((_, n) => n !== i))} />}>
          <View style={{ padding: 14, gap: 12 }}>
            <Input label="Item name" value={l.name} onChangeText={(name) => update(i, { name })} maxLength={100} />
            <Select label="Category" value={String(l.categoryId)} options={categories.map((c) => ({ value: String(c.id), label: c.name }))} onChange={(v) => update(i, { categoryId: Number(v) })} />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}><AmountInput label="Quantity" value={l.quantity} onChangeText={(quantity) => update(i, { quantity })} /></View>
              <View style={{ flex: 1 }}><Select label="Unit" value={l.unit} options={[...new Set([l.unit, ...units])].map((u) => ({ value: u, label: u }))} onChange={(unit) => update(i, { unit })} /></View>
              <View style={{ flex: 1 }}><AmountInput label="Unit price" value={l.unitPrice} onChangeText={(unitPrice) => update(i, { unitPrice })} /></View>
            </View>
          </View>
        </Card>
      ))}
      <Button kind="secondary" label="Add another item" onPress={() => setLines((list) => [...list, { ...blank, categoryId: list[list.length - 1].categoryId }])} />
      <MemberField label="Purchased by" hint="Who went to the market" empty="Not given" value={form.purchasedById} onChange={(purchasedById) => set({ purchasedById })} />
      <MemberField label="Paid by" hint="Whose deposit was used" empty="Shared fund" value={form.paidById} onChange={(paidById) => set({ paidById })} />
      <MethodField value={form.paymentMethod} onChange={(paymentMethod) => set({ paymentMethod })} />
      <Input label="Notes (optional)" value={form.notes} onChangeText={(notes) => set({ notes })} maxLength={300} />
      <PhotoField label="Receipt (optional)" value={form.receiptId} onChange={(receiptId) => set({ receiptId })} />
    </Screen>
  );
}

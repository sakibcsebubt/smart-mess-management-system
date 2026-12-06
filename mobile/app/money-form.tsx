import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Button } from "../src/button";
import { AmountInput, DateField, Input, MemberField, MethodField, Select } from "../src/fields";
import { paymentTypes } from "../src/format";
import { useSave, useSetup } from "../src/session";
import type { Deposit, Payment, Setup } from "../src/types";
import { Loaded, Screen } from "../src/ui";

const hints: Record<string, string> = {
  Deposit: "Goes into the bazar fund. It does not reduce what the member owes.",
  Withdrawal: "Gives unspent bazar money back to the member.",
  BazarAllocation: "Uses the member's unused bazar deposit for their meal cost.",
  Refund: "Money you give back to the member. It raises their balance.",
  Adjustment: "A positive amount is a credit. A negative amount is a charge.",
};

/** Records a bazar deposit or a payment. */
export default function MoneyFormScreen() {
  const { entry, kind, memberId } = useLocalSearchParams<{ entry?: string; kind?: string; memberId?: string }>();
  return <Loaded query={useSetup()}>{(setup) => <Form setup={setup} kind={kind ?? "payment"} memberId={memberId ? Number(memberId) : null} entry={entry ? JSON.parse(entry) : undefined} />}</Loaded>;
}

function Form({ setup, kind, memberId, entry }: { setup: Setup; kind: string; memberId: number | null; entry?: Deposit | Payment }) {
  const { save, busy } = useSave();
  const [form, setForm] = useState({
    memberId: entry?.memberId ?? memberId, type: (entry ? ("kind" in entry ? entry.kind : entry.type) : kind === "deposit" ? "Deposit" : "MonthlyAdvance") as string,
    amount: entry ? String(entry.amount) : "", date: entry?.date ?? setup.today, paymentMethod: entry?.paymentMethod ?? setup.settings.paymentMethods[0], description: entry?.description ?? "",
  });
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const isDeposit = form.type === "Deposit" || form.type === "Withdrawal";
  const types = kind === "deposit" ? [["Deposit", "Deposit into the fund"], ["Withdrawal", "Return unspent money"]] : [...(entry ? [] : [["Deposit", "Bazar deposit"]]), ...Object.entries(paymentTypes)];

  async function submit() {
    const { type, ...rest } = form;
    const body = { ...rest, amount: Number(form.amount), ...(isDeposit ? { kind: type } : { type }) };
    const path = isDeposit ? "deposits" : "payments";
    if (await (entry ? save("PUT", `${path}/${entry.id}`, body) : save("POST", path, body, "Recorded"))) router.back();
  }

  return (
    <Screen footer={<Button label="Save" busy={busy} disabled={!form.memberId || !Number(form.amount) || (form.type === "Adjustment" && !form.description.trim())} onPress={() => void submit()} />}>
      <Stack.Screen options={{ title: kind === "deposit" ? "Bazar deposit" : "Payment" }} />
      <MemberField all value={form.memberId} onChange={(id) => set({ memberId: id })} />
      <Select label="Type" hint={hints[form.type]} value={form.type} options={types.map(([value, label]) => ({ value, label }))} onChange={(type) => set({ type })} />
      <AmountInput label="Amount" inputMode={form.type === "Adjustment" ? "text" : "decimal"} value={form.amount} onChangeText={(amount) => set({ amount })} />
      <DateField label="Date" value={form.date} max={setup.today} onChange={(date) => set({ date })} />
      {form.type !== "BazarAllocation" && <MethodField value={form.paymentMethod} onChange={(paymentMethod) => set({ paymentMethod })} />}
      <Input label={form.type === "Adjustment" ? "Description" : "Description (optional)"} value={form.description} onChangeText={(description) => set({ description })} maxLength={300} />
    </Screen>
  );
}

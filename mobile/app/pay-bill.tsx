import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Button } from "../src/button";
import { AmountInput, DateField, Input, MethodField } from "../src/fields";
import { monthName } from "../src/format";
import { useMoney, useSave, useSetup } from "../src/session";
import { styles as s } from "../src/theme";
import type { Bill, Setup } from "../src/types";
import { Loaded, Screen } from "../src/ui";

export default function PayBillScreen() {
  const { entry } = useLocalSearchParams<{ entry: string }>();
  return <Loaded query={useSetup()}>{(setup) => <Form setup={setup} bill={JSON.parse(entry) as Bill} />}</Loaded>;
}

function Form({ setup, bill }: { setup: Setup; bill: Bill }) {
  const money = useMoney();
  const { save, busy } = useSave();
  const [form, setForm] = useState({ amount: String(bill.due), date: setup.today, paymentMethod: setup.settings.paymentMethods[0], notes: "" });
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  const submit = async () => { if (await save("POST", `bills/${bill.id}/payouts`, { ...form, amount: Number(form.amount) }, "Payment recorded")) router.back(); };
  return (
    <Screen footer={<Button label="Record payment" busy={busy} disabled={!(Number(form.amount) > 0)} onPress={() => void submit()} />}>
      <Text style={s.text}>{bill.label} of {monthName(bill.month)}: {money(bill.due)} is still due{bill.payee && ` to ${bill.payee}`}. You can pay a part of it.</Text>
      <AmountInput label="Amount" value={form.amount} onChangeText={(amount) => set({ amount })} />
      <DateField label="Date" value={form.date} max={setup.today} onChange={(date) => set({ date })} />
      <MethodField value={form.paymentMethod} onChange={(paymentMethod) => set({ paymentMethod })} />
      <Input label="Notes (optional)" value={form.notes} onChangeText={(notes) => set({ notes })} maxLength={300} />
    </Screen>
  );
}

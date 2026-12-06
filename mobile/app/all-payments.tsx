import { router } from "expo-router";
import { useState } from "react";
import { Button } from "../src/button";
import { MemberField } from "../src/fields";
import { LedgerCard } from "../src/lists";
import { useApi, useMoney, useMonth } from "../src/session";
import type { PaymentList } from "../src/types";
import { Loaded, MonthBar, Screen } from "../src/ui";

export default function AllPaymentsScreen() {
  const month = useMonth();
  const money = useMoney();
  const [member, setMember] = useState<number | null>(null);
  const query = useApi<PaymentList>(month && `payments?month=${month}${member ? `&memberId=${member}` : ""}`);
  return (
    <Screen queries={[query]} footer={<Button label="Record payment" onPress={() => router.push({ pathname: "/money-form", params: { kind: "payment" } })} />}>
      <MonthBar />
      <MemberField all empty="All members" value={member} onChange={setMember} />
      <Loaded query={query}>{(d) => <LedgerCard title={`${money(d.total)} received`} kind="payment" entries={d.payments} names />}</Loaded>
    </Screen>
  );
}

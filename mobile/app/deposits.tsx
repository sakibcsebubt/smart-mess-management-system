import { router } from "expo-router";
import { Button } from "../src/button";
import { LedgerCard } from "../src/lists";
import { useApi, useMoney, useMonth, useSession } from "../src/session";
import type { DepositList, FundSummary } from "../src/types";
import { Card, FundCard, Loaded, MonthBar, Row, Screen } from "../src/ui";

export default function DepositsScreen() {
  const owner = useSession().user?.role === "Owner";
  const month = useMonth();
  const money = useMoney();
  const fund = useApi<FundSummary>(month && `deposits/fund?month=${month}`);
  const list = useApi<DepositList>(month && `deposits?month=${month}`);
  return (
    <Screen queries={[fund, list]} footer={owner && <Button label="Record deposit" onPress={() => router.push({ pathname: "/money-form", params: { kind: "deposit" } })} />}>
      <MonthBar />
      <Loaded query={fund}>{(f) => <><FundCard fund={f.fund} /><Card title="Unused deposits">{f.members.map((m, i) => <Row key={m.memberId} first={i === 0} title={owner ? m.name : "My unused deposit"} note={`${money(m.deposited)} deposited, ${money(m.allocated)} used for meals this month`} value={money(m.credit)} />)}</Card></>}</Loaded>
      <Loaded query={list}>{(d) => <LedgerCard title={owner ? "Deposit history" : "My deposits"} kind="deposit" entries={d.deposits} names={owner} />}</Loaded>
    </Screen>
  );
}

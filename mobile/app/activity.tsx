import { useState } from "react";
import { View } from "react-native";
import { Button } from "../src/button";
import { dateTime } from "../src/format";
import { useApi, useSetup } from "../src/session";
import type { Activity, Page } from "../src/types";
import { Card, Empty, Loaded, Row, Screen } from "../src/ui";

export default function ActivityScreen() {
  const [page, setPage] = useState(1);
  const zone = useSetup().data?.settings.timeZone;
  const query = useApi<Page<Activity>>(`activity?page=${page}`);
  return (
    <Screen queries={[query]}>
      <Loaded query={query}>
        {(d) => (
          <>
            <Card>{d.items.map((a, i) => <Row key={a.id} first={i === 0} title={a.summary} note={[a.userName, dateTime(a.at, zone), a.reason && `Reason: ${a.reason}`].filter(Boolean).join(", ")} />)}{!d.items.length && <Empty text="No activity yet." />}</Card>
            {d.total > d.pageSize && <View style={{ flexDirection: "row", gap: 10 }}><View style={{ flex: 1 }}><Button kind="secondary" label="Newer" disabled={page === 1} onPress={() => setPage(page - 1)} /></View><View style={{ flex: 1 }}><Button kind="secondary" label="Older" disabled={page * d.pageSize >= d.total} onPress={() => setPage(page + 1)} /></View></View>}
          </>
        )}
      </Loaded>
    </Screen>
  );
}

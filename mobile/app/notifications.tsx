import { Button } from "../src/button";
import { dateTime } from "../src/format";
import { useApi, useSave, useSetup } from "../src/session";
import type { NotificationList } from "../src/types";
import { Card, Empty, Loaded, Row, Screen } from "../src/ui";

export default function NotificationsScreen() {
  const query = useApi<NotificationList>("notifications");
  const zone = useSetup().data?.settings.timeZone;
  const { save, busy } = useSave();
  return (
    <Screen queries={[query]}>
      <Loaded query={query}>
        {(d) => (
          <>
            {d.unread > 0 && <Button small kind="secondary" label={`Mark ${d.unread} as read`} busy={busy} onPress={() => void save("POST", "notifications/read", undefined, "Marked as read")} />}
            <Card>{d.items.map((n, i) => <Row key={n.id} first={i === 0} title={n.title} note={`${n.body} ${dateTime(n.createdAt, zone)}`} value={n.isRead ? undefined : "New"} tone="good" />)}{!d.items.length && <Empty text="No notifications yet." />}</Card>
          </>
        )}
      </Loaded>
    </Screen>
  );
}

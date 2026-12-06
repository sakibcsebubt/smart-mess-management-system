import { router, type Href } from "expo-router";
import { Button } from "../../src/button";
import { useFeedback } from "../../src/feedback";
import { useApi, useSession } from "../../src/session";
import type { NotificationList } from "../../src/types";
import { Card, Row, Screen, type IconName } from "../../src/ui";

type Item = [title: string, icon: IconName, href: Href];
const owner: Item[] = [
  ["Bazar deposits", "cash-outline", "/deposits"], ["Payments", "wallet-outline", "/all-payments"], ["House rent", "home-outline", "/bills/Rent"], ["Khala bill", "person-outline", "/bills/Khala"],
  ["Utility & expenses", "flash-outline", "/bills/Utility"], ["Monthly settlement", "calculator-outline", "/settlement"], ["Activity logs", "time-outline", "/activity"],
];
const member: Item[] = [["Monthly statement", "document-text-outline", "/statement"], ["Bazar deposits", "cash-outline", "/deposits"]];

export default function MoreScreen() {
  const { user, signOut } = useSession();
  const { confirm } = useFeedback();
  const query = useApi<NotificationList>("notifications");
  const items = user?.role === "Owner" ? owner : member;
  return (
    <Screen queries={[query]}>
      <Card>{items.map(([title, icon, href], i) => <Row key={title} first={i === 0} title={title} icon={icon} onPress={() => router.push(href)} />)}</Card>
      <Card><Row first title="Notifications" icon="notifications-outline" value={query.data?.unread ? String(query.data.unread) : undefined} onPress={() => router.push("/notifications")} /><Row title="Account" note={user?.fullName} icon="settings-outline" onPress={() => router.push("/account")} /></Card>
      <Button kind="secondary" label="Sign out" onPress={async () => { if (await confirm({ title: "Sign out?", body: "You need your password to sign in again.", action: "Sign out" })) await signOut(); }} />
    </Screen>
  );
}

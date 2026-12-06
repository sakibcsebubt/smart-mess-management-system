"use client";

import { useApi, useSave, useSetup } from "@/components/providers";
import { Button, Card, Empty, Loaded, PageHeader } from "@/components/ui";
import { dateTime } from "@/lib/format";
import type { NotificationList } from "@/lib/types";

export default function NotificationsPage() {
  const list = useApi<NotificationList>("notifications");
  const zone = useSetup().data?.settings.timeZone;
  const { save, busy } = useSave();
  return (
    <>
      <PageHeader title="Notifications">
        {!!list.data?.unread && <Button variant="secondary" busy={busy} onClick={() => save("POST", "notifications/read", undefined, "All marked as read")}>Mark all as read</Button>}
      </PageHeader>
      <Loaded query={list}>
        {({ items }) => (
          <Card flush>
            {items.length === 0 && <Empty title="No notifications yet">Payments, statements and bill changes will show up here.</Empty>}
            <ul className="divide-y divide-line">
              {items.map((n) => (
                <li key={n.id} className="flex gap-3 px-5 py-4">
                  <span className={`mt-2 size-2 shrink-0 rounded-full ${n.isRead ? "" : "bg-brand"}`} />
                  <div className="min-w-0 flex-1">
                    <p className={n.isRead ? "" : "font-semibold"}>{n.title}{!n.isRead && <span className="sr-only"> (unread)</span>}</p>
                    <p className="text-soft">{n.body}</p>
                  </div>
                  <time className="shrink-0 text-sm text-soft">{dateTime(n.createdAt, zone)}</time>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </Loaded>
    </>
  );
}

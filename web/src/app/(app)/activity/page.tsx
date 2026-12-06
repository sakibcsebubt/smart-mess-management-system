"use client";

import { useState } from "react";
import { useApi, useSetup } from "@/components/providers";
import { Badge, Button, Card, Empty, Loaded, PageHeader } from "@/components/ui";
import { query as url } from "@/lib/api";
import { dateTime } from "@/lib/format";
import type { Activity, Page } from "@/lib/types";

const modules = ["Members", "Meals", "Bazar", "Bazar Deposits", "House Rent", "Khala Bill", "Utility & Expenses", "Payments", "Monthly Settlement", "Settings"];
const tones = { Created: "good", Updated: "warn", Deleted: "bad", Closed: "plain", Reopened: "bad" } as const;

export default function ActivityPage() {
  const zone = useSetup().data?.settings.timeZone;
  const [filter, setFilter] = useState({ module: "", action: "", from: "", to: "", page: 1 });
  const query = useApi<Page<Activity>>(url("activity", filter));
  const set = (change: Partial<typeof filter>) => setFilter((f) => ({ ...f, page: 1, ...change }));
  return (
    <>
      <PageHeader title="Activity Logs" />
      <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <select className="control" aria-label="Module" value={filter.module} onChange={(e) => set({ module: e.target.value })}><option value="">All modules</option>{modules.map((m) => <option key={m}>{m}</option>)}</select>
        <select className="control" aria-label="Action" value={filter.action} onChange={(e) => set({ action: e.target.value })}><option value="">All actions</option>{Object.keys(tones).map((a) => <option key={a}>{a}</option>)}</select>
        <input type="date" className="control" aria-label="From date" value={filter.from} onChange={(e) => set({ from: e.target.value })} />
        <input type="date" className="control" aria-label="To date" value={filter.to} onChange={(e) => set({ to: e.target.value })} />
      </div>
      <Loaded query={query} rows={8}>
        {(data) => (
          <Card flush>
            {!data.items.length && <Empty title="No activity found" />}
            <ul className="divide-y divide-line">
              {data.items.map((a) => (
                <li key={a.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Badge tone={tones[a.action]}>{a.action}</Badge><span className="min-w-0 flex-1 basis-52">{a.summary}</span><span className="text-sm text-soft">{a.userName}, {dateTime(a.at, zone)}</span></div>
                  {a.reason && <p className="mt-1 text-soft">Reason: {a.reason}</p>}
                  {(a.oldValues || a.newValues) && <details className="mt-1.5"><summary className="w-fit text-sm text-brand">Details</summary><Changes before={a.oldValues} after={a.newValues} /></details>}
                </li>
              ))}
            </ul>
            {data.total > data.pageSize && (
              <div className="flex items-center justify-between gap-3 border-t border-line p-4">
                <Button variant="secondary" small disabled={data.page === 1} onClick={() => setFilter((f) => ({ ...f, page: f.page - 1 }))}>Newer</Button>
                <span className="text-sm text-soft">Page {data.page} of {Math.ceil(data.total / data.pageSize)}</span>
                <Button variant="secondary" small disabled={data.page * data.pageSize >= data.total} onClick={() => setFilter((f) => ({ ...f, page: f.page + 1 }))}>Older</Button>
              </div>
            )}
          </Card>
        )}
      </Loaded>
    </>
  );
}

/** Turns nested values into short text, for example a list of items. */
function show(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (Array.isArray(value)) return value.length ? value.map(show).join("; ") : "-";
  if (typeof value === "object") return Object.entries(value).filter(([k]) => !k.toLowerCase().endsWith("id")).map(([, v]) => show(v)).join(", ");
  return String(value);
}
const label = (key: string) => { const text = key.replace(/([A-Z])/g, " $1").toLowerCase(); return text[0].toUpperCase() + text.slice(1); };

function Changes({ before, after }: { before: string | null; after: string | null }) {
  const read = (json: string | null): Record<string, unknown> => { const v = json ? JSON.parse(json) : {}; return Array.isArray(v) ? { entries: v } : v; };
  const [a, b] = [read(before), read(after)];
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !/id$/i.test(k) && (!before || !after || JSON.stringify(a[k]) !== JSON.stringify(b[k])));
  return (
    <div className="table-wrap mt-2 rounded-lg border border-line">
      <table className="data text-sm">
        <thead><tr><th>Field</th>{before && <th>Before</th>}{after && <th>After</th>}</tr></thead>
        <tbody>{keys.map((k) => <tr key={k}><td className="align-top text-soft">{label(k)}</td>{before && <td className="align-top">{show(a[k])}</td>}{after && <td className="align-top">{show(b[k])}</td>}</tr>)}</tbody>
      </table>
    </div>
  );
}

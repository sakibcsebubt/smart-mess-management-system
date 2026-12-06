"use client";

import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { MemberSelect, MonthPicker } from "@/components/inputs";
import { useApi, useMonth } from "@/components/providers";
import { Button, Card, Empty, Field, Loaded, PageHeader } from "@/components/ui";
import { query as url } from "@/lib/api";
import { date, num } from "@/lib/format";
import type { Report, ReportInfo } from "@/lib/types";

const cell = (value: string | number | null, type: string) =>
  value === null || value === "" ? "" : typeof value === "string" ? (/^\d{4}-\d\d-\d\d$/.test(value) && type === "Date" ? date(value) : value)
    : type === "Money" ? value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : num(value, 3);

export default function ReportsPage() {
  const month = useMonth();
  const reports = useApi<ReportInfo[]>("reports");
  const [key, setKey] = useState("settlement");
  const [filter, setFilter] = useState({ from: "", to: "", memberId: "" });
  const info = reports.data?.find((r) => r.key === key);
  const params = info && { month: info.hasMonth ? month : null, from: info.hasDates ? filter.from : null, to: info.hasDates ? filter.to : null, memberId: info.hasMember ? filter.memberId : null };
  const report = useApi<Report>(params ? url(`reports/${key}`, params) : null);
  const set = (change: Partial<typeof filter>) => setFilter((f) => ({ ...f, ...change }));
  const byDates = info?.hasDates && (filter.from || filter.to);

  return (
    <>
      <PageHeader title="Reports">
        {params && (["pdf", "xlsx"] as const).map((format) => <a key={format} href={`/api/${url(`reports/${key}`, { ...params, format })}`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel px-4 font-medium hover:bg-sunken"><Download className="size-4" aria-hidden />{format === "pdf" ? "PDF" : "Excel"}</a>)}
        <Button variant="secondary" onClick={() => window.print()}><Printer className="size-4" aria-hidden />Print</Button>
      </PageHeader>
      <Loaded query={reports}>
        {(list) => (
          <div className="space-y-5">
            <div className="no-print flex flex-wrap items-end gap-3">
              <Field label="Report" className="w-full sm:w-72"><select className="control" value={key} onChange={(e) => setKey(e.target.value)}>{list.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}</select></Field>
              {info?.hasMonth && !byDates && <MonthPicker />}
              {info?.hasDates && <><Field label="From"><input type="date" className="control" value={filter.from} max={filter.to || undefined} onChange={(e) => set({ from: e.target.value })} /></Field><Field label="To"><input type="date" className="control" value={filter.to} min={filter.from || undefined} onChange={(e) => set({ to: e.target.value })} /></Field></>}
              {byDates && <Button variant="ghost" onClick={() => set({ from: "", to: "" })}>Use month</Button>}
              {info?.hasMember && <Field label="Member"><MemberSelect all empty="All members" value={filter.memberId} onChange={(e) => set({ memberId: e.target.value })} /></Field>}
            </div>
            <Loaded query={report} rows={6}>
              {(r) => (
                <Card title={<span>{r.title}<span className="ml-3 font-normal text-soft">{r.subtitle}</span></span>} action={<span className="text-sm text-soft">Amounts in {r.currency}</span>} flush>
                  {!r.rows.length ? <Empty title="Nothing to report">Try another month or filter.</Empty> : (
                    <div className="table-wrap">
                      <table className="data">
                        <thead><tr>{r.columns.map((c) => <th key={c.label} className={c.type === "Money" || c.type === "Number" ? "n" : ""}>{c.label}</th>)}</tr></thead>
                        <tbody>{r.rows.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j} className={["Money", "Number"].includes(r.columns[j].type) ? "n" : r.columns[j].type === "Date" ? "whitespace-nowrap" : ""}>{cell(v, r.columns[j].type)}</td>)}</tr>)}</tbody>
                        <tfoot><tr>{r.totals.map((v, j) => <td key={j} className={["Money", "Number"].includes(r.columns[j].type) ? "n" : ""}>{cell(v, r.columns[j].type)}</td>)}</tr></tfoot>
                      </table>
                    </div>
                  )}
                </Card>
              )}
            </Loaded>
          </div>
        )}
      </Loaded>
    </>
  );
}

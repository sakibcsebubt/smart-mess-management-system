"use client";

import { ChevronLeft, ChevronRight, Copy, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { MonthPicker } from "@/components/inputs";
import { useApi, useMonth, useSave, useSetup } from "@/components/providers";
import { Badge, Button, Card, Empty, IconButton, Loaded, Notice, PageHeader } from "@/components/ui";
import { addDays, date, dayName, num } from "@/lib/format";
import type { MealDay, MealEntry, MealMonth } from "@/lib/types";

const key = (memberId: number, typeId: number) => `${memberId}-${typeId}`;
const toMap = (entries: MealEntry[]) => Object.fromEntries(entries.map((e) => [key(e.memberId, e.mealTypeId), e.quantity]));

export default function MealsPage() {
  const today = useSetup().data!.today;
  const [day, setDay] = useState(today);
  const [view, setView] = useState<"day" | "month">("day");
  const query = useApi<MealDay>(`meals/day?date=${day}`);
  return (
    <>
      <PageHeader title="Daily Meals">
        <div className="flex rounded-lg border border-line bg-panel p-0.5" role="group" aria-label="View">
          {(["day", "month"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`h-9 rounded-md px-4 font-medium ${view === v ? "bg-brand-tint text-brand" : "text-soft"}`}>{v === "day" ? "Enter meals" : "Month"}</button>)}
        </div>
      </PageHeader>
      {view === "month" ? <MonthView onPick={(d) => { setDay(d); setView("day"); }} /> : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <IconButton label="Previous day" onClick={() => setDay(addDays(day, -1))}><ChevronLeft className="size-5" /></IconButton>
            <input type="date" aria-label="Date" className="control max-w-44" value={day} max={addDays(today, 1)} onChange={(e) => e.target.value && setDay(e.target.value)} />
            <IconButton label="Next day" disabled={day > today} onClick={() => setDay(addDays(day, 1))}><ChevronRight className="size-5" /></IconButton>
            {day !== today && <Button variant="ghost" small onClick={() => setDay(today)}>Today</Button>}
          </div>
          {/* A new key per day drops unsaved numbers instead of moving them to another date. */}
          <Loaded query={query}>{(data) => <DaySheet key={`${data.date}-${data.isSaved}`} day={data} />}</Loaded>
        </div>
      )}
    </>
  );
}

function DaySheet({ day }: { day: MealDay }) {
  const { save, busy } = useSave();
  const [values, setValues] = useState<Record<string, number>>(() => toMap(day.entries));
  const value = (memberId: number, typeId: number) => values[key(memberId, typeId)] ?? 0;
  const set = (memberId: number, typeId: number, quantity: number) => setValues((v) => ({ ...v, [key(memberId, typeId)]: Math.min(20, Math.max(0, Math.round(quantity * 2) / 2)) }));
  const saved = toMap(day.entries);
  const changed = day.members.some((m) => day.mealTypes.some((t) => value(m.id, t.id) !== (saved[key(m.id, t.id)] ?? 0)));
  const total = (rows: { id: number }[], types: { id: number }[]) => rows.reduce((s, m) => s + types.reduce((x, t) => x + value(m.id, t.id), 0), 0);

  const fillColumn = (typeId: number) => {
    const all = day.members.every((m) => value(m.id, typeId) === 1);
    setValues((v) => ({ ...v, ...Object.fromEntries(day.members.map((m) => [key(m.id, typeId), all ? 0 : 1])) }));
  };
  const submit = () => save("PUT", "meals/day", {
    date: day.date,
    entries: day.members.flatMap((m) => day.mealTypes.map((t) => ({ memberId: m.id, mealTypeId: t.id, quantity: value(m.id, t.id) }))),
  }, "Meals saved");

  if (!day.members.length) return <Card><Empty title="Nobody lived here on this date">Add members or choose another date.</Empty></Card>;
  return (
    <Card flush title={<span className="flex items-center gap-2">{dayName(day.date)}{day.isSaved ? <Badge tone="good">Saved</Badge> : <Badge tone="warn">Not entered</Badge>}</span>}
      action={!day.isLocked && <Button variant="secondary" small disabled={!day.previous.length} onClick={() => setValues(toMap(day.previous))}><Copy className="size-4" aria-hidden />Copy previous day</Button>}>
      {day.isLocked && <div className="p-4"><Notice>This month is closed. Reopen it in Monthly Settlement to change meals.</Notice></div>}
      <div className="sm:overflow-x-auto">
        <table className="data meal-sheet">
          <thead>
            <tr>
              <th>Member</th>
              {day.mealTypes.map((t) => <th key={t.id} className="text-center">{day.isLocked ? t.name : <button type="button" className="rounded px-1 underline decoration-dotted underline-offset-4 hover:text-ink" title={`Set ${t.name} to 1 for everyone, or clear it`} onClick={() => fillColumn(t.id)}>{t.name}</button>}</th>)}
              <th className="n">Total</th>
            </tr>
          </thead>
          <tbody>
            {day.members.map((m) => (
              <tr key={m.id}>
                <td className="min-w-28 font-medium">{m.name}</td>
                {day.mealTypes.map((t) => {
                  const v = value(m.id, t.id);
                  return (
                    <td key={t.id} className="px-1!">
                      <div className="mx-auto flex w-fit items-center rounded-lg border border-line">
                        <button type="button" disabled={day.isLocked || v <= 0} aria-label={`Less ${t.name} for ${m.name}`} className="grid h-10 w-8 place-items-center text-soft disabled:opacity-30 sm:w-9" onClick={() => set(m.id, t.id, v - 0.5)}><Minus className="size-4" /></button>
                        <input inputMode="decimal" type="number" min={0} max={20} step={0.5} disabled={day.isLocked} aria-label={`${t.name} for ${m.name}`} value={v} onFocus={(e) => e.target.select()} onChange={(e) => set(m.id, t.id, Number(e.target.value))}
                          className={`h-10 w-9 [appearance:textfield] bg-transparent text-center font-semibold [&::-webkit-inner-spin-button]:appearance-none ${v ? "" : "text-soft/60"}`} />
                        <button type="button" disabled={day.isLocked} aria-label={`More ${t.name} for ${m.name}`} className="grid h-10 w-8 place-items-center text-soft disabled:opacity-30 sm:w-9" onClick={() => set(m.id, t.id, v + (v === 0 ? 1 : 0.5))}><Plus className="size-4" /></button>
                      </div>
                    </td>
                  );
                })}
                <td className="n font-semibold">{num(total([m], day.mealTypes))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td>Total</td>{day.mealTypes.map((t) => <td key={t.id} className="text-center">{num(total(day.members, [t]))}</td>)}<td className="n">{num(total(day.members, day.mealTypes))}</td></tr></tfoot>
        </table>
      </div>
      {!day.isLocked && (
        <div className="sticky bottom-0 flex items-center justify-end gap-3 rounded-b-xl border-t border-line bg-panel p-4">
          {changed && <span className="text-sm text-soft">Not saved yet</span>}
          <Button busy={busy} disabled={day.isSaved && !changed} onClick={submit}>Save meals</Button>
        </div>
      )}
    </Card>
  );
}

function MonthView({ onPick }: { onPick: (date: string) => void }) {
  const month = useMonth();
  const query = useApi<MealMonth>(`meals/month?month=${month}`);
  return (
    <div className="space-y-4">
      <MonthPicker />
      <Loaded query={query}>
        {(data) => {
          const cells = new Map<string, number>();
          for (const e of data.entries) cells.set(`${e.date}|${e.memberId}`, (cells.get(`${e.date}|${e.memberId}`) ?? 0) + e.quantity);
          return (
            <Card title={`${num(data.total)} meals`} flush>
              {!data.days.length ? <Empty title="No meals this month" /> : (
                <div className="table-wrap">
                  <table className="data">
                    <thead><tr><th>Date</th>{data.members.map((m) => <th key={m.memberId} className="n">{m.name}</th>)}<th className="n">Total</th></tr></thead>
                    <tbody>
                      {data.days.map((d) => (
                        <tr key={d.date}>
                          <td className="whitespace-nowrap"><button type="button" className="text-brand hover:underline" onClick={() => onPick(d.date)}>{date(d.date, { weekday: "short", day: "numeric", month: "short" })}</button></td>
                          {data.members.map((m) => <td key={m.memberId} className="n">{num(cells.get(`${d.date}|${m.memberId}`) ?? 0)}</td>)}
                          <td className="n font-semibold">{num(d.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot><tr><td>Total</td>{data.members.map((m) => <td key={m.memberId} className="n">{num(m.total)}</td>)}<td className="n">{num(data.total)}</td></tr></tfoot>
                  </table>
                </div>
              )}
            </Card>
          );
        }}
      </Loaded>
    </div>
  );
}

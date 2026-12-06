"use client";

import { useState, type FormEvent } from "react";
import { useSave, useSetup } from "@/components/providers";
import { Button, Card, Field, PageHeader } from "@/components/ui";
import { shareRules } from "@/lib/format";
import type { Category, CategoryGroup, MealType, Settings } from "@/lib/types";

const groups: Record<CategoryGroup, string> = { Bazar: "Bazar", Utility: "Utilities", Household: "Household" };

export default function SettingsPage() {
  const setup = useSetup().data!;
  const s = setup.settings;
  const { save, busy } = useSave();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    await save("PUT", "settings", {
      ...form, monthStartDay: Number(form.monthStartDay ?? s.monthStartDay), khalaInMealRate: form.khalaInMealRate === "on",
      paymentMethods: form.paymentMethods.split(",").map((m) => m.trim()).filter(Boolean),
    } as unknown as Settings, "Settings saved");
  }
  const rule = (name: "rentShareRule" | "khalaShareRule" | "utilityShareRule", label: string) => (
    <Field label={label}><select name={name} className="control" defaultValue={s[name]}><option value="ByDays">{shareRules.ByDays}</option><option value="Equal">{shareRules.Equal}</option></select></Field>
  );

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Mess">
          <form onSubmit={submit} className="space-y-4">
            <Field label="Mess name"><input name="messName" className="control" defaultValue={s.messName} required maxLength={100} /></Field>
            <Field label="Address"><input name="messAddress" className="control" defaultValue={s.messAddress ?? ""} maxLength={300} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Currency"><input name="currency" className="control" defaultValue={s.currency} required minLength={3} maxLength={3} /></Field>
              <Field label="Time zone"><input name="timeZone" className="control" defaultValue={s.timeZone} required /></Field>
            </div>
            <Field label="Month starts on day" hint={setup.lastClosedMonth ? "Cannot change after a month has been closed." : "Use 1 for calendar months."}><input name="monthStartDay" type="number" min={1} max={28} className="control" defaultValue={s.monthStartDay} disabled={!!setup.lastClosedMonth} required /></Field>
            <Field label="Payment methods" hint="Separate them with commas."><input name="paymentMethods" className="control" defaultValue={s.paymentMethods.join(", ")} required /></Field>
            <div className="grid gap-4 sm:grid-cols-3">{rule("rentShareRule", "Share rent")}{rule("khalaShareRule", "Share Khala bill")}{rule("utilityShareRule", "Share utilities")}</div>
            <p className="text-sm text-soft">Used for new bills. You can still choose differently for each bill.</p>
            <label className="flex items-center gap-2.5"><input type="checkbox" name="khalaInMealRate" defaultChecked={s.khalaInMealRate} className="accent-(--brand)" />Include Khala salary in the meal rate</label>
            <Button type="submit" busy={busy}>Save settings</Button>
          </form>
        </Card>
        <div className="space-y-5">
          <Card title="Meal types" flush>
            <ul className="divide-y divide-line">{setup.mealTypes.map((t) => <MealTypeRow key={t.id} type={t} />)}</ul>
            <AddRow placeholder="New meal type" onAdd={(name) => save("POST", "settings/meal-types", { name, sortOrder: Math.max(...setup.mealTypes.map((t) => t.sortOrder)) + 1, isActive: true }, "Meal type added")} />
          </Card>
          {(Object.keys(groups) as CategoryGroup[]).map((group) => (
            <Card key={group} title={`${groups[group]} categories`} flush>
              <ul className="divide-y divide-line">{setup.categories.filter((c) => c.group === group).map((c) => <CategoryRow key={c.id} category={c} />)}</ul>
              <AddRow placeholder="New category" onAdd={(name) => save("POST", "settings/categories", { name, group, includeInMealRate: group === "Bazar", isActive: true }, "Category added")} />
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}

const Toggle = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex items-center gap-1.5 text-sm whitespace-nowrap"><input type="checkbox" className="accent-(--brand)" checked={checked} onChange={(e) => onChange(e.target.checked)} />{label}</label>
);

/** Saves the new name when the field loses focus or Enter is pressed. */
function NameInput({ value, onSave }: { value: string; onSave: (name: string) => void }) {
  return <input key={value} aria-label={`Name of ${value}`} defaultValue={value} maxLength={50} className="min-w-0 flex-1 basis-36 rounded bg-transparent py-1 hover:bg-sunken"
    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} onBlur={(e) => { const name = e.target.value.trim(); if (!name) e.target.value = value; else if (name !== value) onSave(name); }} />;
}

function CategoryRow({ category }: { category: Category }) {
  const { save } = useSave();
  const update = (change: Partial<Category>) => save("PUT", `settings/categories/${category.id}`, { ...category, ...change });
  return <li className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 py-2.5"><NameInput value={category.name} onSave={(name) => update({ name })} /><Toggle label="In meal rate" checked={category.includeInMealRate} onChange={(includeInMealRate) => update({ includeInMealRate })} /><Toggle label="Active" checked={category.isActive} onChange={(isActive) => update({ isActive })} /></li>;
}

function MealTypeRow({ type }: { type: MealType }) {
  const { save } = useSave();
  const update = (change: Partial<MealType>) => save("PUT", `settings/meal-types/${type.id}`, { ...type, ...change });
  return <li className="flex items-center gap-5 px-5 py-2.5"><NameInput value={type.name} onSave={(name) => update({ name })} /><Toggle label="Active" checked={type.isActive} onChange={(isActive) => update({ isActive })} /></li>;
}

function AddRow({ placeholder, onAdd }: { placeholder: string; onAdd: (name: string) => Promise<unknown> }) {
  const [name, setName] = useState("");
  return (
    <form className="flex gap-2 border-t border-line p-4" onSubmit={async (e) => { e.preventDefault(); if (await onAdd(name)) setName(""); }}>
      <input className="control" aria-label={placeholder} placeholder={placeholder} value={name} onChange={(e) => setName(e.target.value)} required maxLength={50} />
      <Button type="submit" variant="secondary">Add</Button>
    </form>
  );
}

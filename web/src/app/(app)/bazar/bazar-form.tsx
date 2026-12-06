"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { FileInput, MemberSelect, MethodSelect } from "@/components/inputs";
import { useMoney, useSave, useSetup } from "@/components/providers";
import { Button, Dialog, Field, FormActions, IconButton } from "@/components/ui";
import type { Bazar } from "@/lib/types";

const units = ["KG", "Gram", "Litre", "Piece", "Dozen", "Packet", "Bundle"];
interface Line { id: number; name: string; categoryId: number; quantity: string; unit: string; unitPrice: string }

const lineTotal = (l: Line) => Math.round(Number(l.quantity) * Number(l.unitPrice) * 100 + 1e-6) / 100 || 0;

export function BazarForm({ bazar, onClose }: { bazar?: Bazar; onClose: () => void }) {
  const setup = useSetup().data!;
  const money = useMoney();
  const { save, busy } = useSave();
  const used = new Set(bazar?.items.map((i) => i.categoryId));
  const categories = setup.categories.filter((c) => c.group === "Bazar" && (c.isActive || used.has(c.id)));
  const blank = (id: number): Line => ({ id, name: "", categoryId: categories[0]?.id ?? 0, quantity: "1", unit: "KG", unitPrice: "" });
  const [receiptId, setReceiptId] = useState(bazar?.receiptId ?? null);
  const [lines, setLines] = useState<Line[]>(() => bazar?.items.map((i, id) => ({ ...i, id, quantity: String(i.quantity), unitPrice: String(i.unitPrice) })) ?? [blank(0)]);
  const update = (id: number, change: Partial<Line>) => setLines((list) => list.map((l) => (l.id === id ? { ...l, ...change } : l)));
  const add = () => setLines((list) => [...list, { ...blank(Math.max(...list.map((l) => l.id)) + 1), categoryId: list[list.length - 1].categoryId }]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      date: form.get("date"), paymentMethod: form.get("paymentMethod"), notes: form.get("notes"), receiptId, reason: form.get("reason"),
      purchasedById: Number(form.get("purchasedById")) || null, paidById: Number(form.get("paidById")) || null,
      items: lines.map((l) => ({ name: l.name, categoryId: l.categoryId, unit: l.unit, quantity: Number(l.quantity), unitPrice: Number(l.unitPrice) })),
    };
    if (await (bazar ? save("PUT", `bazar/${bazar.id}`, body) : save("POST", "bazar", body, "Bazar added"))) onClose();
  }

  return (
    <Dialog title={bazar ? "Edit bazar" : "Add bazar"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Date"><input name="date" type="date" className="control" defaultValue={bazar?.date ?? setup.today} max={setup.today} required /></Field>
          <Field label="Purchased by" hint="Who went to the market"><MemberSelect name="purchasedById" empty="Not given" defaultValue={bazar?.purchasedBy?.id ?? ""} /></Field>
          <Field label="Paid by" hint="Whose deposit was used"><MemberSelect name="paidById" empty="Shared fund" defaultValue={bazar?.paidBy?.id ?? ""} /></Field>
          <Field label="Payment method"><MethodSelect defaultValue={bazar?.paymentMethod} /></Field>
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Items</legend>
          <div className="space-y-3">
            {lines.map((l, i) => (
              <div key={l.id} className="grid grid-cols-6 items-center gap-2 max-md:rounded-lg max-md:border max-md:border-line max-md:p-3 md:grid-cols-[1.6fr_1.3fr_0.7fr_0.9fr_0.9fr_auto_auto]">
                <input aria-label={`Item ${i + 1} name`} placeholder="Item name" className="control max-md:col-span-6" value={l.name} onChange={(e) => update(l.id, { name: e.target.value })} required maxLength={100} />
                <select aria-label="Category" className="control max-md:col-span-6" value={l.categoryId} onChange={(e) => update(l.id, { categoryId: Number(e.target.value) })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <input aria-label="Quantity" type="number" inputMode="decimal" min="0.001" step="0.001" className="control max-md:col-span-2" value={l.quantity} onChange={(e) => update(l.id, { quantity: e.target.value })} required />
                <input aria-label="Unit" list="units" className="control max-md:col-span-2" value={l.unit} onChange={(e) => update(l.id, { unit: e.target.value })} required maxLength={20} />
                <input aria-label="Unit price" placeholder="Price" type="number" inputMode="decimal" min="0.01" step="0.01" className="control max-md:col-span-2" value={l.unitPrice} onChange={(e) => update(l.id, { unitPrice: e.target.value })} required />
                <span className="min-w-20 font-semibold tabular-nums max-md:col-span-5 md:text-right">{money(lineTotal(l))}</span>
                <IconButton label={`Remove item ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((list) => list.filter((x) => x.id !== l.id))}><Trash2 className="size-4" /></IconButton>
              </div>
            ))}
          </div>
          <datalist id="units">{units.map((u) => <option key={u}>{u}</option>)}</datalist>
          <div className="mt-3 flex items-center justify-between">
            <Button variant="secondary" small onClick={add}><Plus className="size-4" aria-hidden />Add item</Button>
            <p className="text-lg">Total <strong>{money(lines.reduce((s, l) => s + lineTotal(l), 0))}</strong></p>
          </div>
        </fieldset>
        <Field label="Notes (optional)"><input name="notes" className="control" defaultValue={bazar?.notes ?? ""} maxLength={300} /></Field>
        {bazar && <Field label="Reason for the change (optional)"><input name="reason" className="control" maxLength={300} /></Field>}
        <div className="flex flex-wrap items-end justify-between gap-3"><FileInput value={receiptId} onChange={setReceiptId} /><FormActions busy={busy} onCancel={onClose} /></div>
      </form>
    </Dialog>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { monthName, shareRules } from "@/lib/format";
import type { Bill, BillKind, BillList, ShareRule } from "@/lib/types";
import { FileInput, MethodSelect } from "./inputs";
import { useApi, useMembers, useMoney, useSave, useSetup } from "./providers";
import { Button, Dialog, Field, FormActions } from "./ui";

/** New rent and salary records start from the latest one, so a normal month is two clicks. */
export function BillForm({ kind, month, bill, onClose }: { kind: BillKind; month: string; bill?: Bill; onClose: () => void }) {
  const history = useApi<BillList>(bill || kind === "Utility" ? null : `bills?kind=${kind}`);
  if (!bill && kind !== "Utility" && history.isPending) return null;
  return <Form kind={kind} month={month} bill={bill} last={history.data?.bills[0]} onClose={onClose} />;
}

function Form({ kind, month, bill, last, onClose }: { kind: BillKind; month: string; bill?: Bill; last?: Bill; onClose: () => void }) {
  const setup = useSetup().data!;
  const members = useMembers().data ?? [];
  const money = useMoney();
  const { save, busy } = useSave();
  const from = bill ?? last;
  const defaultRule = { Rent: setup.settings.rentShareRule, Khala: setup.settings.khalaShareRule, Utility: setup.settings.utilityShareRule }[kind];
  const [amount, setAmount] = useState(String(from?.baseAmount ?? ""));
  const [extra, setExtra] = useState(String(bill?.additionalAmount || ""));
  const [rule, setRule] = useState<ShareRule>(bill?.shareRule ?? defaultRule);
  const [shares, setShares] = useState<Record<number, string>>(() => Object.fromEntries((bill?.shares ?? []).map((s) => [s.memberId, String(s.amount)])));
  const [receiptId, setReceiptId] = useState(bill?.receiptId ?? null);

  const total = Math.round((Number(amount) + Number(extra)) * 100) / 100;
  const shared = Math.round(Object.values(shares).reduce((s, v) => s + Number(v), 0) * 100) / 100;
  const people = members.filter((m) => m.joiningDate.slice(0, 7) <= month && (!m.leavingDate || m.leavingDate.slice(0, 7) >= month) || shares[m.id]);

  function splitEqually() {
    const cents = Math.round(total * 100);
    const each = Math.floor(cents / people.length);
    setShares(Object.fromEntries(people.map((m, i) => [m.id, String((each + (i < cents - each * people.length ? 1 : 0)) / 100)])));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = {
      kind, month, date: form.get("date"), dueDate: form.get("dueDate") || null, categoryId: Number(form.get("categoryId")) || null, payee: form.get("payee"),
      baseAmount: Number(amount), additionalAmount: Number(extra), shareRule: rule, notes: form.get("notes"), reason: form.get("reason"), receiptId,
      shares: rule === "Custom" ? Object.entries(shares).map(([id, v]) => ({ memberId: Number(id), amount: Number(v) })) : null,
    };
    if (await (bill ? save("PUT", `bills/${bill.id}`, body) : save("POST", "bills", body, "Added"))) onClose();
  }

  const name = { Rent: "house rent", Khala: "Khala salary", Utility: "expense" }[kind];
  return (
    <Dialog title={`${bill ? "Edit" : "Add"} ${name}, ${monthName(month)}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {kind === "Utility" ? (
          <Field label="Category">
            <select name="categoryId" className="control" defaultValue={bill?.categoryId ?? ""} required>
              <option value="" disabled>Choose a category</option>
              {setup.categories.filter((c) => c.group !== "Bazar" && (c.isActive || c.id === bill?.categoryId)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        ) : <Field label={kind === "Khala" ? "Khala's name" : "Landlord (optional)"}><input name="payee" className="control" defaultValue={from?.payee} required={kind === "Khala"} maxLength={100} /></Field>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={{ Rent: "Monthly rent", Khala: "Monthly salary", Utility: "Amount" }[kind]}><input type="number" inputMode="decimal" step="0.01" min="0.01" className="control" value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
          {kind === "Rent" && <Field label="Additional charges (optional)"><input type="number" inputMode="decimal" step="0.01" min="0" className="control" value={extra} onChange={(e) => setExtra(e.target.value)} /></Field>}
          <Field label={kind === "Utility" ? "Bill date" : "Date"}><input name="date" type="date" className="control" defaultValue={bill?.date ?? setup.today} required /></Field>
          <Field label="Due date (optional)"><input name="dueDate" type="date" className="control" defaultValue={bill?.dueDate ?? ""} /></Field>
        </div>
        <Field label="Sharing" hint={rule === "ByDays" ? "Equal for everyone who stays the whole month. Members who join or leave pay for their days." : undefined}>
          <select className="control" value={rule} onChange={(e) => setRule(e.target.value as ShareRule)}>{Object.entries(shareRules).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
        </Field>
        {rule === "Custom" && (
          <fieldset className="rounded-lg border border-line p-3">
            <legend className="px-1 text-sm font-medium">Share of each member</legend>
            <div className="space-y-2">
              {people.map((m) => (
                <label key={m.id} className="flex items-center justify-between gap-3">{m.fullName}
                  <input type="number" inputMode="decimal" step="0.01" min="0" className="control max-w-32 text-right" value={shares[m.id] ?? ""} onChange={(e) => setShares((s) => ({ ...s, [m.id]: e.target.value }))} />
                </label>
              ))}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <Button variant="secondary" small disabled={!total || !people.length} onClick={splitEqually}>Start from equal shares</Button>
              <span className={shared === total ? "text-good" : "text-bad"}>{shared === total ? "Adds up" : `${money(Math.abs(total - shared))} ${shared < total ? "left to share" : "too much"}`}</span>
            </div>
          </fieldset>
        )}
        <Field label="Notes (optional)"><input name="notes" className="control" defaultValue={bill?.notes ?? ""} maxLength={300} /></Field>
        {bill && <Field label="Reason for the change (optional)"><input name="reason" className="control" maxLength={300} /></Field>}
        <FileInput value={receiptId} onChange={setReceiptId} />
        <FormActions busy={busy} onCancel={onClose} />
      </form>
    </Dialog>
  );
}

export function PayoutForm({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const today = useSetup().data!.today;
  const money = useMoney();
  const { save, busy } = useSave();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    if (await save("POST", `bills/${bill.id}/payouts`, { ...form, amount: Number(form.amount) }, "Payment recorded")) onClose();
  }
  return (
    <Dialog title={`Pay ${bill.label.toLowerCase()}, ${monthName(bill.month)}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-soft">{money(bill.due)} is still due{bill.payee && ` to ${bill.payee}`}. You can pay a part of it.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount"><input name="amount" type="number" inputMode="decimal" step="0.01" min="0.01" max={bill.due} defaultValue={bill.due} className="control" required /></Field>
          <Field label="Date"><input name="date" type="date" className="control" defaultValue={today} max={today} required /></Field>
        </div>
        <Field label="Payment method"><MethodSelect /></Field>
        <Field label="Notes (optional)"><input name="notes" className="control" maxLength={300} /></Field>
        <FormActions busy={busy} onCancel={onClose} label="Record payment" />
      </form>
    </Dialog>
  );
}

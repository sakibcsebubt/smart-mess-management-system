"use client";

import { useState, type FormEvent } from "react";
import { paymentTypes } from "@/lib/format";
import type { Deposit, Payment, PaymentType } from "@/lib/types";
import { MemberSelect, MethodSelect } from "./inputs";
import { useSave, useSetup } from "./providers";
import { Dialog, Field, FormActions } from "./ui";

export type EntryType = PaymentType | "Deposit" | "Withdrawal";

const depositTypes: [EntryType, string][] = [["Deposit", "Deposit into the fund"], ["Withdrawal", "Return unspent money"]];
const hints: Partial<Record<EntryType, string>> = {
  Deposit: "Goes into the bazar fund. It does not reduce what the member owes.",
  Withdrawal: "Takes unspent money out of the fund and gives it back to the member.",
  BazarAllocation: "Uses the member's unused bazar deposit for their meal cost. No cash moves.",
  Refund: "Money you give back to the member. It raises their balance.",
  Adjustment: "A positive amount is a credit for the member. A negative amount is a charge.",
};

/** Records money from or to a member: a bazar deposit, or a payment against their balance. */
export function MoneyForm({ kind, entry, onClose }: { kind: "deposit" | "payment"; entry?: Deposit | Payment; onClose: () => void }) {
  const today = useSetup().data!.today;
  const { save, busy } = useSave();
  const [type, setType] = useState<EntryType>(entry ? ("kind" in entry ? entry.kind : entry.type) : kind === "deposit" ? "Deposit" : "MonthlyAdvance");
  const isDeposit = type === "Deposit" || type === "Withdrawal";
  const options: [string, string][] = kind === "deposit" ? depositTypes
    : [...(entry ? [] : [["Deposit", "Bazar deposit"] as [string, string]]), ...Object.entries(paymentTypes)];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const body = { paymentMethod: "Cash", ...form, memberId: Number(form.memberId), amount: Number(form.amount), ...(isDeposit ? { kind: type } : { type }) };
    const path = isDeposit ? "deposits" : "payments";
    if (await (entry ? save("PUT", `${path}/${entry.id}`, body) : save("POST", path, body, "Recorded"))) onClose();
  }

  return (
    <Dialog title={entry ? "Edit entry" : kind === "deposit" ? "Record bazar deposit" : "Record payment"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Member"><MemberSelect name="memberId" all required defaultValue={entry?.memberId ?? ""} /></Field>
        <Field label="Type" hint={hints[type]}>
          <select className="control" value={type} onChange={(e) => setType(e.target.value as EntryType)}>{options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount"><input name="amount" type="number" inputMode="decimal" step="0.01" min={type === "Adjustment" ? undefined : "0.01"} className="control" defaultValue={entry?.amount} required /></Field>
          <Field label="Date"><input name="date" type="date" className="control" defaultValue={entry?.date ?? today} max={today} required /></Field>
        </div>
        {type !== "BazarAllocation" && <Field label="Payment method"><MethodSelect defaultValue={entry?.paymentMethod} /></Field>}
        <Field label={type === "Adjustment" ? "Description" : "Description (optional)"}><input name="description" className="control" defaultValue={entry?.description ?? ""} maxLength={300} required={type === "Adjustment"} /></Field>
        {entry && <Field label="Reason for the change (optional)"><input name="reason" className="control" maxLength={300} /></Field>}
        <FormActions busy={busy} onCancel={onClose} />
      </form>
    </Dialog>
  );
}

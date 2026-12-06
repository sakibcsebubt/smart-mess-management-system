"use client";

import { ChevronLeft, ChevronRight, Paperclip, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type SelectHTMLAttributes } from "react";
import { api } from "@/lib/api";
import { addMonths, monthName } from "@/lib/format";
import { useApp, useMembers, useMonth, useMonths, useSetup } from "./providers";
import { Badge, Button, IconButton } from "./ui";

export function MonthPicker() {
  const { setMonth } = useApp();
  const month = useMonth();
  const current = useSetup().data?.currentMonth;
  const closed = useMonths().data?.find((m) => m.month === month)?.isClosed;
  if (!month || !current) return null;
  return (
    <div className="flex items-center gap-1 rounded-lg border border-line bg-panel">
      <IconButton label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft className="size-4" /></IconButton>
      <span className="min-w-32 text-center font-medium" aria-live="polite">{monthName(month)}</span>
      {closed && <Badge>Closed</Badge>}
      <IconButton label="Next month" disabled={month >= addMonths(current, 1)} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight className="size-4" /></IconButton>
    </div>
  );
}

/** Lists active members, plus the selected one if they have left. */
export function MemberSelect({ empty, all, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { empty?: string; all?: boolean }) {
  const members = useMembers().data ?? [];
  return (
    <select {...props} className={`control ${props.className ?? ""}`}>
      <option value="" disabled={props.required}>{empty ?? "Choose a member"}</option>
      {members.filter((m) => all || m.isActive || String(m.id) === String(props.value ?? props.defaultValue)).map((m) => (
        <option key={m.id} value={m.id}>{m.fullName}{m.isActive ? "" : " (left)"}</option>
      ))}
    </select>
  );
}

export function MethodSelect(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const methods = useSetup().data?.settings.paymentMethods ?? [];
  const current = String(props.defaultValue ?? "");
  return (
    <select name="paymentMethod" {...props} className="control">
      {(current && !methods.includes(current) ? [current, ...methods] : methods).map((m) => <option key={m}>{m}</option>)}
    </select>
  );
}

export function FileInput({ value, onChange, label = "Attach receipt" }: { value: string | null; onChange: (id: string | null) => void; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    try {
      onChange((await api<{ id: string }>("files", "POST", form)).id);
    } catch (error) {
      toast((error as Error).message, true);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-2">
      <input ref={input} type="file" hidden accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => upload(e.target.files?.[0])} />
      {value && <FileLink id={value} />}
      <Button variant="secondary" small busy={busy} onClick={() => input.current?.click()}><Paperclip className="size-4" aria-hidden />{value ? "Replace" : label}</Button>
      {value && <IconButton label="Remove file" onClick={() => onChange(null)}><X className="size-4" /></IconButton>}
    </div>
  );
}

export const FileLink = ({ id, children = "Receipt" }: { id: string; children?: string }) => (
  <a href={`/api/files/${id}`} target="_blank" className="inline-flex items-center gap-1 text-brand underline underline-offset-2"><Paperclip className="size-3.5" aria-hidden />{children}</a>
);

export function Avatar({ name, photoId, large }: { name: string; photoId: string | null; large?: boolean }) {
  const size = large ? 64 : 36;
  if (photoId) return <Image unoptimized src={`/api/files/${photoId}`} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full bg-brand-tint font-semibold text-brand" style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {[...name.trim()][0]?.toUpperCase()}
    </span>
  );
}

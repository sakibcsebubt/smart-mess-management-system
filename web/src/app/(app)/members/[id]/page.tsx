"use client";

import { Download } from "lucide-react";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Avatar, MonthPicker } from "@/components/inputs";
import { MealCalendar } from "@/components/meal-calendar";
import { useApi, useMonth, useSave, useSetup } from "@/components/providers";
import { StatementView } from "@/components/statement-view";
import { Badge, Button, Card, Dialog, Field, FormActions, Loaded } from "@/components/ui";
import { date } from "@/lib/format";
import type { MealMonth, Member, Statement } from "@/lib/types";
import { MemberForm } from "../member-form";

export default function MemberPage() {
  const { id } = useParams<{ id: string }>();
  const month = useMonth();
  const today = useSetup().data?.today;
  const member = useApi<Member>(`members/${id}`);
  const statement = useApi<Statement>(`settlements/${month}/members/${id}`);
  const meals = useApi<MealMonth>(`meals/month?month=${month}&memberId=${id}`);
  const { save, busy } = useSave();
  const [dialog, setDialog] = useState<"edit" | "leave" | "password" | null>(null);
  const close = () => setDialog(null);

  const send = (path: string, message: string) => async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (await save("POST", `members/${id}/${path}`, Object.fromEntries(new FormData(event.currentTarget)), message)) close();
  };

  return (
    <Loaded query={member}>
      {(m) => (
        <div className="space-y-5">
          <header className="flex flex-wrap items-center gap-4">
            <Avatar name={m.fullName} photoId={m.photoId} large />
            <div className="min-w-0 flex-1 basis-60">
              <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">{m.fullName}{m.isActive ? <Badge tone="good">Active</Badge> : <Badge>Left</Badge>}</h1>
              <p className="text-soft">{[m.phone, m.email, m.address].filter(Boolean).join(", ")}</p>
              <p className="text-soft">Joined {date(m.joiningDate)}{m.leavingDate && `, last day ${date(m.leavingDate)}`}{m.username && `. Signs in as ${m.username}.`}</p>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setDialog("edit")}>Edit</Button>
              {!m.isOwner && <Button variant="secondary" onClick={() => setDialog("password")}>Reset password</Button>}
              {m.isActive ? <Button variant="secondary" onClick={() => setDialog("leave")}>Deactivate</Button>
                : <Button variant="secondary" busy={busy} onClick={() => save("POST", `members/${id}/activate`, {}, "Member activated")}>Activate</Button>}
            </div>
          </header>
          <div className="no-print flex flex-wrap items-center justify-between gap-2">
            <MonthPicker />
            <a href={`/api/reports/statement/${month}/${id}?format=pdf`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel px-4 font-medium hover:bg-sunken"><Download className="size-4" aria-hidden />Statement PDF</a>
          </div>
          <Loaded query={statement} rows={7}>{(s) => <StatementView statement={s} />}</Loaded>
          <Loaded query={meals}>{(data) => <Card title="Meals" flush><MealCalendar meals={data} memberId={m.id} /></Card>}</Loaded>

          {dialog === "edit" && <MemberForm member={m} onClose={close} />}
          {dialog === "leave" && (
            <Dialog title={`Deactivate ${m.fullName}`} onClose={close}>
              <form onSubmit={send("deactivate", "Member deactivated")} className="space-y-4">
                <p className="text-soft">The login stops working. All records stay, and any balance is carried forward. Bills shared by days count up to the leaving date.</p>
                <Field label="Last day in the mess"><input name="leavingDate" type="date" className="control" defaultValue={m.leavingDate ?? today} min={m.joiningDate} required /></Field>
                <Field label="Reason (optional)"><input name="reason" className="control" maxLength={300} /></Field>
                <FormActions busy={busy} onCancel={close} label="Deactivate" />
              </form>
            </Dialog>
          )}
          {dialog === "password" && (
            <Dialog title="Reset password" onClose={close}>
              <form onSubmit={send("reset-password", "Password reset")} className="space-y-4">
                <Field label={`New password for ${m.fullName}`} hint="At least 8 characters. They will be signed out everywhere."><input name="newPassword" className="control" minLength={8} autoComplete="off" required /></Field>
                <FormActions busy={busy} onCancel={close} label="Reset password" />
              </form>
            </Dialog>
          )}
        </div>
      )}
    </Loaded>
  );
}

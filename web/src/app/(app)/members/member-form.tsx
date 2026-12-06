"use client";

import { useState, type FormEvent } from "react";
import { Avatar, FileInput } from "@/components/inputs";
import { useMe, useSave, useSetup } from "@/components/providers";
import { Dialog, Field, FormActions } from "@/components/ui";
import type { Member } from "@/lib/types";

export function MemberForm({ member, onClose }: { member?: Member; onClose: () => void }) {
  const me = useMe().data;
  const today = useSetup().data?.today;
  const { save, busy } = useSave();
  const [photoId, setPhotoId] = useState(member?.photoId ?? null);
  const [name, setName] = useState(member?.fullName ?? "");
  const [linkToOwner, setLinkToOwner] = useState(false);
  const ownLogin = member ? !member.isOwner : !linkToOwner;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const body = { ...form, photoId, leavingDate: form.leavingDate || null, linkToOwner, username: ownLogin ? form.username : null };
    const saved = member ? await save("PUT", `members/${member.id}`, body) : await save("POST", "members", body, "Member added");
    if (saved) onClose();
  }

  return (
    <Dialog title={member ? "Edit member" : "Add member"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {!member && me && me.memberId === null && (
          <label className="flex items-start gap-2.5 rounded-lg bg-sunken p-3">
            <input type="checkbox" className="mt-1 accent-(--brand)" checked={linkToOwner} onChange={(e) => { setLinkToOwner(e.target.checked); if (e.target.checked && !name) setName(me.fullName); }} />
            <span>This is me. I also live and eat in this mess.</span>
          </label>
        )}
        <div className="flex items-center gap-4"><Avatar name={name || "?"} photoId={photoId} large /><FileInput value={photoId} onChange={setPhotoId} label="Add photo" /></div>
        <Field label="Full name"><input name="fullName" className="control" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Phone"><input name="phone" type="tel" className="control" defaultValue={member?.phone} required /></Field>
          <Field label="Email (optional)"><input name="email" type="email" className="control" defaultValue={member?.email ?? ""} /></Field>
          <Field label="Joining date"><input name="joiningDate" type="date" className="control" defaultValue={member?.joiningDate ?? today} required /></Field>
          {member && <Field label="Leaving date" hint="Last day in the mess."><input name="leavingDate" type="date" className="control" defaultValue={member.leavingDate ?? ""} /></Field>}
        </div>
        <Field label="Address (optional)"><input name="address" className="control" defaultValue={member?.address ?? ""} maxLength={300} /></Field>
        {ownLogin && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Username"><input name="username" className="control" defaultValue={member?.username ?? ""} autoComplete="off" autoCapitalize="none" required /></Field>
            {!member && <Field label="Password" hint="At least 8 characters."><input name="password" className="control" autoComplete="off" minLength={8} required /></Field>}
          </div>
        )}
        <FormActions busy={busy} onCancel={onClose} />
      </form>
    </Dialog>
  );
}

"use client";

import type { FormEvent } from "react";
import { useMe, useSave } from "@/components/providers";
import { Button, Card, Field, PageHeader } from "@/components/ui";

export default function AccountPage() {
  const me = useMe().data!;
  const { save, busy } = useSave();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    if (await save("POST", "auth/change-password", { currentPassword: form.get("current"), newPassword: form.get("next") }, "Password changed")) element.reset();
  }

  return (
    <>
      <PageHeader title="Account" />
      <Card title="Change password" className="max-w-lg">
        <form onSubmit={submit} className="space-y-4">
          <p className="text-soft">Signed in as {me.fullName} ({me.username}). Changing the password signs you out everywhere else.</p>
          <Field label="Current password"><input name="current" type="password" className="control" autoComplete="current-password" required /></Field>
          <Field label="New password" hint="At least 8 characters."><input name="next" type="password" className="control" autoComplete="new-password" minLength={8} required /></Field>
          <Button type="submit" busy={busy}>Change password</Button>
        </form>
      </Card>
    </>
  );
}

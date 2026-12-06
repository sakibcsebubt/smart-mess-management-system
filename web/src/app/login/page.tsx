"use client";

import { Eye, EyeOff } from "lucide-react";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { Button, Field, IconButton, Notice } from "@/components/ui";
import { api } from "@/lib/api";

export default function LoginPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      await api("auth/login", "POST", { username: form.get("username"), password: form.get("password") });
      window.location.assign("/dashboard");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Image src="/icon.svg" alt="" width={56} height={56} unoptimized priority />
        <h1 className="mt-5 text-3xl font-semibold tracking-tight">Smart Mess</h1>
        <p className="mt-1 text-soft">Sign in to see your meals, bazar and balance.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          {error && <Notice tone="bad">{error}</Notice>}
          <Field label="Username"><input name="username" className="control" autoComplete="username" autoCapitalize="none" required autoFocus /></Field>
          <div className="relative">
            <Field label="Password"><input name="password" type={visible ? "text" : "password"} className="control pr-11" autoComplete="current-password" required /></Field>
            <span className="absolute right-0.5 bottom-0.5"><IconButton label={visible ? "Hide characters" : "Show characters"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</IconButton></span>
          </div>
          <Button type="submit" busy={busy} className="w-full">Sign in</Button>
        </form>
        <p className="mt-6 text-sm text-soft">Forgot your password? Ask your mess owner to reset it.</p>
      </div>
    </main>
  );
}

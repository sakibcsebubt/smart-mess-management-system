"use client";

import { AlertTriangle, LoaderCircle, X } from "lucide-react";
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-on-brand hover:bg-brand-strong",
  secondary: "border border-line bg-panel hover:bg-sunken",
  ghost: "text-soft hover:bg-brand-tint hover:text-ink",
  danger: "bg-bad text-panel hover:opacity-90",
};

export function Button({ variant = "primary", busy, small, className = "", children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean; small?: boolean }) {
  return (
    <button type="button" {...props} disabled={props.disabled || busy}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors disabled:opacity-50 ${small ? "h-9 px-3 text-sm" : "h-10 px-4"} ${variants[variant]} ${className}`}>
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function IconButton({ label, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...props}
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-soft transition-colors hover:bg-brand-tint hover:text-ink disabled:opacity-40">
      {children}
    </button>
  );
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-soft">{hint}</span>}
    </label>
  );
}

export function Card({ title, action, children, className = "", flush }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={`min-w-0 rounded-xl border border-line bg-panel ${className}`}>
      {title && (
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2 sm:px-5">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </header>
      )}
      <div className={flush ? "" : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, note, tone }: { label: string; value: ReactNode; note?: ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="min-w-0 p-4 sm:px-5">
      <dt className="text-sm text-soft">{label}</dt>
      <dd className={`mt-0.5 text-xl font-semibold ${tone === "bad" ? "text-bad" : tone === "good" ? "text-good" : ""}`}>{value}</dd>
      {note && <dd className="text-sm text-soft">{note}</dd>}
    </div>
  );
}

/** Related figures in one panel, divided by hairlines. */
export function StatRow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <dl className={`grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line *:bg-panel sm:grid-cols-[repeat(auto-fit,minmax(160px,1fr))] ${className}`}>
      {children}
    </dl>
  );
}

const tones = {
  good: "bg-brand-tint text-good",
  bad: "bg-bad-tint text-bad",
  warn: "bg-warn-tint text-warn",
  plain: "bg-sunken text-soft",
};

export function Badge({ tone = "plain", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-sm font-medium whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

export const billTone = { Paid: "good", Partial: "warn", Unpaid: "bad" } as const;

export function Notice({ tone = "warn", children }: { tone?: "warn" | "bad" | "good"; children: ReactNode }) {
  return (
    <div role="status" className={`flex items-start gap-2.5 rounded-lg px-4 py-3 ${tones[tone]}`}>
      {tone !== "good" && <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-5 py-12 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-sm text-soft">{children}</div>}
    </div>
  );
}

export function Loading({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 rounded-xl border border-line bg-panel p-5" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="h-6 animate-pulse rounded bg-line/60" style={{ width: `${92 - i * 11}%` }} />)}
    </div>
  );
}

/** Shows loading, error or the data of a query. */
export function Loaded<T>({ query, rows, children }: { query: { data?: T; error: Error | null; refetch: () => unknown }; rows?: number; children: (data: T) => ReactNode }) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (!query.error) return <Loading rows={rows} />;
  return (
    <div className="rounded-xl border border-line bg-panel px-5 py-12 text-center" role="alert">
      <p className="font-medium">{query.error.message}</p>
      <Button variant="secondary" className="mt-4" onClick={() => query.refetch()}>Try again</Button>
    </div>
  );
}

export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

/** Mount it to open it. Closing calls onClose, which should unmount it. */
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose(); }}
      className={`max-h-[92dvh] w-[calc(100%-1.5rem)] rounded-2xl bg-panel p-0 text-ink shadow-2xl ${wide ? "max-w-4xl" : "max-w-lg"}`}>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-panel py-3 pr-3 pl-5">
        <h2 id={id} className="text-lg font-semibold">{title}</h2>
        <IconButton label="Close" onClick={onClose}><X className="size-5" /></IconButton>
      </header>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export function FormActions({ busy, onCancel, label = "Save" }: { busy: boolean; onCancel: () => void; label?: string }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      <Button type="submit" busy={busy}>{label}</Button>
    </div>
  );
}

/** A labelled bar list for comparing one amount between people or categories. */
export function BarList({ items, format }: { items: { name: string; amount: number }[]; format: (value: number) => string }) {
  const max = Math.max(...items.map((i) => i.amount), 0);
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.name} title={`${item.name}: ${format(item.amount)}`}>
          <div className="flex justify-between gap-3">
            <span className="truncate">{item.name}</span>
            <span className="font-medium tabular-nums">{format(item.amount)}</span>
          </div>
          <div className="mt-1 h-2 bg-sunken">
            <div className="h-full rounded-r bg-(--series-1)" style={{ width: `${max > 0 ? Math.max((item.amount / max) * 100, 0) : 0}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

"use client";

import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "@/lib/api";
import { money as formatMoney } from "@/lib/format";
import type { Member, Month, Setup, User } from "@/lib/types";
import { Button, Dialog, Field } from "./ui";

interface Toast { id: number; text: string; bad?: boolean }
interface ConfirmOptions { title: string; body: ReactNode; action: string; danger?: boolean; reason?: boolean }
type Answer = { reason: string } | null;

interface AppContext {
  toast: (text: string, bad?: boolean) => void;
  confirm: (options: ConfirmOptions) => Promise<Answer>;
  month: string | null;
  setMonth: (month: string) => void;
}

const Context = createContext<AppContext | null>(null);

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  }));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [question, setQuestion] = useState<(ConfirmOptions & { answer: (a: Answer) => void }) | null>(null);
  const [month, setMonth] = useState<string | null>(null);

  const toast = useCallback((text: string, bad?: boolean) => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list, { id, text, bad }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), bad ? 7000 : 3500);
  }, []);
  const confirm = useCallback((options: ConfirmOptions) => new Promise<Answer>((resolve) => setQuestion({ ...options, answer: resolve })), []);
  const value = useMemo(() => ({ toast, confirm, month, setMonth }), [toast, confirm, month]);

  const answer = (a: Answer) => { question?.answer(a); setQuestion(null); };

  return (
    <QueryClientProvider client={client}>
      <Context.Provider value={value}>
        {children}
        {question && (
          <Dialog title={question.title} onClose={() => answer(null)}>
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); answer({ reason: String(new FormData(e.currentTarget).get("reason") ?? "") }); }}>
              <div className="text-soft">{question.body}</div>
              {question.reason && <Field label="Reason"><input name="reason" className="control" required maxLength={300} autoFocus /></Field>}
              <div className="flex justify-end gap-2">
                <Button variant="secondary" onClick={() => answer(null)}>Cancel</Button>
                <Button type="submit" variant={question.danger ? "danger" : "primary"}>{question.action}</Button>
              </div>
            </form>
          </Dialog>
        )}
        <div popover="manual" ref={(node) => { if (node && toasts.length) { if (node.matches(":popover-open")) node.hidePopover(); node.showPopover(); } }}
          aria-live="polite" className="pointer-events-none inset-auto right-4 bottom-4 m-0 space-y-2 overflow-visible bg-transparent">
          {toasts.map((t) => (
            <div key={t.id} className="flex max-w-sm items-start gap-2.5 rounded-lg bg-ink px-4 py-3 text-panel shadow-lg">
              {t.bad ? <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />}
              {t.text}
            </div>
          ))}
        </div>
      </Context.Provider>
    </QueryClientProvider>
  );
}

export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error("useApp needs Providers");
  return value;
}

/** Reads an API path. The path is the cache key. */
export const useApi = <T,>(path: string | null) => useQuery({ queryKey: [path], queryFn: () => api<T>(path!), enabled: path !== null });

export const useMe = () => useApi<User>("auth/me");
export const useSetup = () => useApi<Setup>("settings");
export const useMonths = () => useApi<Month[]>("settlements");
export const useMembers = () => useApi<Member[]>("members");

/** The month chosen in the header. It stays selected between pages. */
export function useMonth() {
  const { month } = useApp();
  const current = useSetup().data?.currentMonth;
  return month ?? current ?? null;
}

export function useMoney() {
  const currency = useSetup().data?.settings.currency;
  return useCallback((value: number) => formatMoney(value, currency), [currency]);
}

/**
 * Sends a change and refreshes everything on screen, because one entry can affect many totals.
 * Asks before recording a possible duplicate. Resolves to undefined when it was not saved.
 */
export function useSave() {
  const client = useQueryClient();
  const { toast, confirm } = useApp();
  const [busy, setBusy] = useState(false);

  const save = useCallback(async <T,>(method: string, path: string, body?: object, message = "Saved"): Promise<{ data: T } | undefined> => {
    setBusy(true);
    try {
      let data: T;
      try {
        data = await api<T>(path, method, body);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "possible_duplicate") throw error;
        if (!(await confirm({ title: "Record it again?", body: error.message, action: "Save anyway" }))) return undefined;
        data = await api<T>(path, method, { ...body, confirmDuplicate: true });
      }
      await client.invalidateQueries();
      toast(message);
      return { data };
    } catch (error) {
      toast((error as Error).message, true);
      return undefined;
    } finally {
      setBusy(false);
    }
  }, [client, confirm, toast]);

  const remove = useCallback(async (path: string, title: string, body: ReactNode) => {
    const answer = await confirm({ title, body, action: "Delete", danger: true, reason: true });
    if (answer) await save("DELETE", `${path}?reason=${encodeURIComponent(answer.reason)}`, undefined, "Deleted");
  }, [confirm, save]);

  return { save, remove, busy };
}

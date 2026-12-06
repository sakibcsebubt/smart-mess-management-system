import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError, connection, defaultServer } from "./api";
import { money as formatMoney } from "./format";
import { storage } from "./storage";
import type { Login, Member, Setup, User } from "./types";
import { useFeedback } from "./feedback";

const client = new QueryClient({
  defaultOptions: { queries: { staleTime: 15_000, retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500) } },
});

interface Session {
  ready: boolean;
  user: User | null;
  signIn: (server: string, username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  month: string | null;
  setMonth: (month: string) => void;
}
const Context = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [month, setMonth] = useState<string | null>(null);

  const signOut = useCallback(async () => {
    connection.token = null;
    setUser(null);
    setMonth(null);
    client.clear();
    await Promise.all([storage.remove("token"), storage.remove("user")]);
  }, []);

  const start = useCallback(async (login: Login) => {
    connection.token = login.token;
    await Promise.all([storage.set("token", login.token), storage.set("user", JSON.stringify(login.user))]);
    setUser(login.user);
  }, []);

  useEffect(() => {
    connection.onExpired = () => void signOut();
    (async () => {
      try {
        const [server, token, saved] = await Promise.all([storage.get("server"), storage.get("token"), storage.get("user")]);
        connection.server = server ?? defaultServer;
        if (token && saved) {
          connection.token = token;
          setUser(JSON.parse(saved) as User);
        }
      } catch {
        await signOut(); // Unreadable storage, for example after restoring a backup on a new phone.
      } finally {
        setReady(true);
      }
    })();
  }, [signOut]);

  const value = useMemo<Session>(() => ({
    ready, user, signOut, month, setMonth,
    signIn: async (server, username, password) => {
      connection.server = server.trim().replace(/\/+$/, "");
      const login = await api<Login>("auth/login", "POST", { username, password });
      await storage.set("server", connection.server);
      client.clear();
      await start(login);
    },
    changePassword: async (currentPassword, newPassword) => start(await api<Login>("auth/change-password", "POST", { currentPassword, newPassword })),
  }), [ready, user, month, signOut, start]);

  return <QueryClientProvider client={client}><Context.Provider value={value}>{children}</Context.Provider></QueryClientProvider>;
}

export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error("useSession needs SessionProvider");
  return value;
}

export const useApi = <T,>(path: string | null) => useQuery({ queryKey: [path], queryFn: () => api<T>(path!), enabled: path !== null });
export const useSetup = () => useApi<Setup>("settings");
export const useMembers = () => useApi<Member[]>("members");
export function useMonth() {
  const current = useSetup().data?.currentMonth;
  return useSession().month ?? current ?? null;
}
export function useMoney() {
  const currency = useSetup().data?.settings.currency;
  return useCallback((value: number) => formatMoney(value, currency), [currency]);
}

/** Sends a change, then refreshes everything on screen. Returns true when it was saved. */
export function useSave() {
  const queries = useQueryClient();
  const { toast, confirm } = useFeedback();
  const [busy, setBusy] = useState(false);

  const save = useCallback(async (method: string, path: string, body?: object, message = "Saved") => {
    setBusy(true);
    try {
      try {
        await api(path, method, body);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "possible_duplicate") throw error;
        if (!(await confirm({ title: "Record it again?", body: error.message, action: "Save anyway" }))) return false;
        await api(path, method, { ...body, confirmDuplicate: true });
      }
      void queries.invalidateQueries();
      toast(message);
      return true;
    } catch (error) {
      toast((error as Error).message, true);
      return false;
    } finally {
      setBusy(false);
    }
  }, [queries, confirm, toast]);

  const remove = useCallback(async (path: string, title: string, body: string) => {
    const answer = await confirm({ title, body, action: "Delete", danger: true, reason: true });
    return answer ? save("DELETE", `${path}?reason=${encodeURIComponent(answer.reason)}`, undefined, "Deleted") : false;
  }, [confirm, save]);

  return { save, remove, busy };
}

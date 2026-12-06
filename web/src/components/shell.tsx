"use client";

import {
  Bell, BookOpenCheck, Calculator, ChartColumn, History, House, LayoutDashboard, LogOut, Menu, PiggyBank, Plug, ReceiptText,
  Settings, ShoppingBasket, UserRound, Users, Utensils, WalletCards, X, type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { NotificationList } from "@/lib/types";
import { useApi, useMe, useSetup } from "./providers";
import { IconButton, Loaded } from "./ui";

type Item = [href: string, label: string, icon: LucideIcon];

const ownerMenu: Item[][] = [
  [["/dashboard", "Dashboard", LayoutDashboard], ["/members", "Members", Users], ["/meals", "Daily Meals", Utensils]],
  [["/bazar", "Bazar Management", ShoppingBasket], ["/deposits", "Bazar Deposits", PiggyBank], ["/meal-rate", "Meal Calculation", Calculator]],
  [["/rent", "House Rent", House], ["/khala", "Khala Bill", UserRound], ["/utilities", "Utility & Expenses", Plug]],
  [["/payments", "Payments", WalletCards], ["/settlement", "Monthly Settlement", BookOpenCheck], ["/reports", "Reports", ChartColumn]],
  [["/activity", "Activity Logs", History], ["/settings", "Settings", Settings]],
];
const memberMenu: Item[][] = [
  [["/dashboard", "Dashboard", LayoutDashboard], ["/my/meals", "My Meals", Utensils], ["/my/expenses", "My Expenses", ReceiptText]],
  [["/my/deposits", "My Bazar Deposits", PiggyBank], ["/my/payments", "My Payments", WalletCards], ["/my/statement", "Monthly Statement", BookOpenCheck]],
  [["/notifications", "Notifications", Bell]],
];
const shared = ["/dashboard", "/notifications", "/account"];

export function Shell({ children }: { children: ReactNode }) {
  const me = useMe();
  const setup = useSetup();
  const unread = useApi<NotificationList>("notifications").data?.unread ?? 0;
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const isOwner = me.data?.role === "Owner";
  const misplaced = me.data && !shared.includes(pathname) && pathname.startsWith("/my/") === isOwner;
  useEffect(() => { if (misplaced) router.replace("/dashboard"); }, [misplaced, router]);

  async function signOut() {
    await api("auth/logout", "POST");
    window.location.assign("/login");
  }

  return (
    <div className="lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside id="menu" className={`no-print fixed inset-y-0 left-0 z-40 flex w-[270px] flex-col border-r border-line bg-panel lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:w-auto ${open ? "" : "max-lg:hidden"}`}>
        <div className="flex h-16 shrink-0 items-center gap-2.5 px-4">
          <Image src="/icon.svg" alt="" width={34} height={34} unoptimized />
          <span className="min-w-0 flex-1 truncate text-lg font-semibold">{setup.data?.settings.messName ?? "Smart Mess"}</span>
          <span className="lg:hidden"><IconButton label="Close menu" onClick={() => setOpen(false)}><X className="size-5" /></IconButton></span>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 pb-4">
          {me.data && (isOwner ? ownerMenu : memberMenu).map((group, i) => (
            <ul key={i} className={i ? "mt-2 border-t border-line pt-2" : ""}>
              {group.map(([href, label, Icon]) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href}>
                    <Link href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
                      className={`flex h-10 items-center gap-3 rounded-lg px-3 transition-colors ${active ? "bg-brand-tint font-semibold text-brand" : "text-soft hover:bg-sunken hover:text-ink"}`}>
                      <Icon className="size-[18px]" aria-hidden />{label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ))}
        </nav>
        {me.data && (
          <div className="flex items-center gap-1 border-t border-line p-3">
            <Link href="/account" onClick={() => setOpen(false)} className="min-w-0 flex-1 rounded-lg px-3 py-1.5 hover:bg-sunken">
              <span className="block truncate font-medium">{me.data.fullName}</span>
              <span className="block text-sm text-soft">{isOwner ? "Owner" : "Member"} account</span>
            </Link>
            <IconButton label="Sign out" onClick={signOut}><LogOut className="size-[18px]" /></IconButton>
          </div>
        )}
      </aside>

      <div className="relative min-w-0">
        <div className="no-print flex h-14 items-center justify-between px-4 max-lg:border-b max-lg:border-line max-lg:bg-panel lg:absolute lg:top-4 lg:right-6 lg:px-0">
          <span className="lg:hidden"><IconButton label="Open menu" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(true)}><Menu className="size-5" /></IconButton></span>
          <span className="truncate font-semibold lg:hidden">{setup.data?.settings.messName}</span>
          <Link href="/notifications" aria-label={`Notifications, ${unread} unread`} className="relative grid size-10 place-items-center rounded-lg text-soft hover:bg-brand-tint hover:text-ink">
            <Bell className="size-5" aria-hidden />
            {unread > 0 && <span className="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-bad px-1 text-[11px] leading-none font-semibold text-panel">{unread > 9 ? "9+" : unread}</span>}
          </Link>
        </div>
        <main className="mx-auto max-w-[1240px] px-4 py-6 sm:px-6 lg:pr-20 lg:pl-8">
          <Loaded query={me}>{() => <Loaded query={setup}>{() => (misplaced ? null : children)}</Loaded>}</Loaded>
        </main>
      </div>
    </div>
  );
}

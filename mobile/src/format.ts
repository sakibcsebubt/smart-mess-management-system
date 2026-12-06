import type { PaymentType, ShareRule } from "./types";

export const num = (value: number, digits = 2) => value.toLocaleString("en-US", { maximumFractionDigits: digits });

export const money = (value: number, currency = "BDT") => {
  const text = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return `${value < 0 ? "−" : ""}${currency === "BDT" ? "৳" : `${currency} `}${text}`;
};

/** Dates travel as "2026-12-06" and are shown without any time zone shift. */
export const date = (value: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(`${value.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });

export const dayName = (value: string) => date(value, { weekday: "long", day: "numeric", month: "long" });
export const monthName = (value: string) => date(`${value}-01`, { month: "long", year: "numeric" });

export const addDays = (value: string, days: number) => {
  const d = new Date(`${value}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const addMonths = (value: string, months: number) => {
  const d = new Date(`${value}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 7);
};

export const dateTime = (value: string, timeZone = "Asia/Dhaka") =>
  new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone });

export const paymentTypes: Record<PaymentType, string> = {
  MonthlyAdvance: "Monthly advance",
  MealPayment: "Meal payment",
  RentPayment: "House rent",
  KhalaPayment: "Khala bill",
  UtilityPayment: "Utility",
  AdditionalCollection: "Additional collection",
  Refund: "Refund to member",
  Adjustment: "Adjustment",
  BazarAllocation: "Paid from bazar deposit",
};

export const shareRules: Record<ShareRule, string> = { ByDays: "By days stayed", Equal: "Equal", Custom: "Custom amounts" };

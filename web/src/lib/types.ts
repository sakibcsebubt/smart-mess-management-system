// Response types of the API. Shared with the mobile app: run `npm run sync-types` in mobile/ after a change.

export type Role = "Owner" | "Member";
export type ShareRule = "ByDays" | "Equal" | "Custom";
export type BillKind = "Rent" | "Khala" | "Utility";
export type CategoryGroup = "Bazar" | "Utility" | "Household";
export type DepositKind = "Deposit" | "Withdrawal";
export type PaymentType =
  | "MonthlyAdvance" | "MealPayment" | "RentPayment" | "KhalaPayment" | "UtilityPayment"
  | "AdditionalCollection" | "Refund" | "Adjustment" | "BazarAllocation";

export interface User { id: number; username: string; fullName: string; role: Role; memberId: number | null; photoId: string | null }
export interface Login { token: string; expiresAt: string; user: User }

export interface Settings {
  messName: string; messAddress: string | null; currency: string; timeZone: string; monthStartDay: number;
  rentShareRule: ShareRule; khalaShareRule: ShareRule; utilityShareRule: ShareRule; khalaInMealRate: boolean; paymentMethods: string[];
}
export interface Category { id: number; name: string; group: CategoryGroup; includeInMealRate: boolean; isActive: boolean }
export interface MealType { id: number; name: string; sortOrder: number; isActive: boolean }
export interface Setup {
  settings: Settings; categories: Category[]; mealTypes: MealType[]; today: string; currentMonth: string; lastClosedMonth: string | null;
}
export interface Month { month: string; label: string; isClosed: boolean; closedAt: string | null }

export interface Member {
  id: number; fullName: string; phone: string; email: string | null; address: string | null; photoId: string | null;
  joiningDate: string; leavingDate: string | null; isActive: boolean; username: string | null; isOwner: boolean; lastLoginAt: string | null;
}
export interface Person { id: number; name: string }
export interface NamedAmount { name: string; amount: number }

export interface MealEntry { memberId: number; mealTypeId: number; quantity: number }
export interface MealDay {
  date: string; isSaved: boolean; isLocked: boolean; mealTypes: MealType[]; members: Person[];
  entries: MealEntry[]; previous: MealEntry[]; total: number;
}
export interface MealMonth {
  month: string; start: string; end: string; total: number; mealTypes: MealType[];
  members: { memberId: number; name: string; total: number }[];
  days: { date: string; total: number }[];
  entries: (MealEntry & { date: string })[];
}

export interface BazarItem { name: string; categoryId: number; category: string; quantity: number; unit: string; unitPrice: number; total: number }
export interface Bazar {
  id: number; date: string; purchasedBy: Person | null; paidBy: Person | null; paymentMethod: string;
  notes: string | null; receiptId: string | null; total: number; items: BazarItem[];
}
export interface BazarList { total: number; transactions: Bazar[]; byCategory: NamedAmount[]; byPayer: NamedAmount[] }

export interface Fund { opening: number; deposited: number; withdrawn: number; spent: number; remaining: number }
export interface Deposit {
  id: number; memberId: number; member: string; kind: DepositKind; date: string; amount: number; paymentMethod: string; description: string | null;
}
export interface DepositList { deposited: number; withdrawn: number; deposits: Deposit[] }
export interface FundSummary {
  month: string; fund: Fund; members: { memberId: number; name: string; deposited: number; allocated: number; credit: number }[];
}

export interface Payment {
  id: number; memberId: number; member: string; date: string; type: PaymentType; amount: number; paymentMethod: string; description: string | null;
}
export interface PaymentList { total: number; payments: Payment[] }

export interface Bill {
  id: number; kind: BillKind; month: string; date: string; dueDate: string | null; categoryId: number | null; label: string; payee: string;
  baseAmount: number; additionalAmount: number; total: number; shareRule: ShareRule; notes: string | null; receiptId: string | null;
  paid: number; due: number; status: "Unpaid" | "Partial" | "Paid"; inMealRate: boolean;
  shares: { memberId: number; name: string; amount: number; basis: string }[];
  payouts: { id: number; date: string; amount: number; paymentMethod: string; notes: string | null }[];
}
export interface BillList { total: number; paid: number; due: number; earlierDue: number; bills: Bill[]; earlier: Bill[] }

export interface Charge {
  billId: number | null; kind: "Meal" | "Rent" | "Khala" | "Utility" | "Other"; label: string; total: number; amount: number; basis: string;
}
export interface MemberSettlement {
  memberId: number; name: string; days: number; meals: number; mealCost: number; rent: number; khala: number; utility: number; other: number;
  previousBalance: number; totalPayable: number; payments: number; balance: number;
  deposited: number; allocated: number; depositCredit: number; charges: Charge[];
}
export interface SettlementResult {
  period: string; periodLabel: string; start: string; end: string;
  mealExpenses: { label: string; amount: number }[]; mealExpenseTotal: number; totalMeals: number; mealRate: number;
  fund: Fund;
  totals: {
    mealCost: number; rent: number; khala: number; utility: number; other: number; expenses: number;
    previousBalance: number; payments: number; outstanding: number; advance: number;
  };
  members: MemberSettlement[]; problems: string[];
}
export interface Settlement {
  result: SettlementResult; isClosed: boolean; closedAt: string | null; canClose: boolean; closeBlockedBy: string | null; canReopen: boolean;
}
export interface Statement {
  messName: string; currency: string; isClosed: boolean; month: string; monthLabel: string; start: string; end: string;
  mealRate: number; mealExpenseTotal: number; totalMeals: number; member: MemberSettlement; payments: Payment[]; deposits: Deposit[];
}

export interface Activity {
  id: number; at: string; userName: string; module: string; action: "Created" | "Updated" | "Deleted" | "Closed" | "Reopened";
  summary: string; oldValues: string | null; newValues: string | null; reason: string | null;
}
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }
export interface NotificationList {
  unread: number; items: { id: number; type: string; title: string; body: string; createdAt: string; isRead: boolean }[];
}

export interface RecentBazar { id: number; date: string; items: string; purchasedBy: string | null; total: number }
export interface OwnerDashboard {
  month: string; monthLabel: string; activeMembers: number; todayMeals: number; todayByType: NamedAmount[]; monthMeals: number; fund: Fund;
  mealRate: number; rent: number; khala: number; utilities: number; totalExpenses: number; payments: number; outstanding: number;
  mealsByMember: NamedAmount[]; depositsByMember: NamedAmount[]; expenseBreakdown: NamedAmount[];
  balances: { memberId: number; name: string; payable: number; paid: number; balance: number }[];
  trend: { month: string; label: string; income: number; expense: number }[];
  recentBazar: RecentBazar[]; recentActivity: Activity[];
}
export interface MemberDashboard {
  statement: Statement; fund: Fund; todayMeals: number; dailyMeals: { date: string; total: number }[]; recentBazar: RecentBazar[];
}

export interface ReportInfo { key: string; title: string; hasMonth: boolean; hasDates: boolean; hasMember: boolean }
export interface Report {
  title: string; subtitle: string; messName: string; currency: string;
  columns: { label: string; type: "Text" | "Date" | "Number" | "Money" }[]; rows: (string | number | null)[][]; totals: (string | number | null)[];
}

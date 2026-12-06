// SpendWise — expense data model + stats engine (pure functions, fully tested via node).

export type CategoryId =
  | "food"
  | "transport"
  | "housing"
  | "bills"
  | "shopping"
  | "entertainment"
  | "health"
  | "other";

export interface Category {
  id: CategoryId;
  label: string;
  icon: string;
  color: string; // hex, used in charts + chips
  soft: string; // tailwind bg class for chips
}

export const CATEGORIES: Category[] = [
  { id: "food", label: "Food & Dining", icon: "🍽️", color: "#f97316", soft: "bg-orange-100 text-orange-800" },
  { id: "transport", label: "Transport", icon: "🚌", color: "#0ea5e9", soft: "bg-sky-100 text-sky-800" },
  { id: "housing", label: "Housing & Rent", icon: "🏠", color: "#8b5cf6", soft: "bg-violet-100 text-violet-800" },
  { id: "bills", label: "Bills & Utilities", icon: "💡", color: "#eab308", soft: "bg-yellow-100 text-yellow-800" },
  { id: "shopping", label: "Shopping", icon: "🛍️", color: "#ec4899", soft: "bg-pink-100 text-pink-800" },
  { id: "entertainment", label: "Entertainment", icon: "🎬", color: "#22c55e", soft: "bg-green-100 text-green-800" },
  { id: "health", label: "Health", icon: "💊", color: "#ef4444", soft: "bg-red-100 text-red-800" },
  { id: "other", label: "Other", icon: "📦", color: "#64748b", soft: "bg-slate-200 text-slate-700" },
];

export function categoryById(id: string): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];
}

export interface Expense {
  id: string;
  description: string;
  amount: number; // in the chosen currency
  category: CategoryId;
  date: string; // YYYY-MM-DD (local date)
  createdAt: number;
}

export interface Settings {
  currency: string; // USD, EUR, GBP, PKR, INR, AED
  monthlyBudget: number; // 0 = no budget set
}

export const CURRENCIES: Record<string, { symbol: string; label: string }> = {
  USD: { symbol: "$", label: "US Dollar" },
  EUR: { symbol: "€", label: "Euro" },
  GBP: { symbol: "£", label: "British Pound" },
  PKR: { symbol: "Rs ", label: "Pakistani Rupee" },
  INR: { symbol: "₹", label: "Indian Rupee" },
  AED: { symbol: "AED ", label: "UAE Dirham" },
};

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function todayISO(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function monthKey(dateISO: string): string {
  return dateISO.slice(0, 7); // YYYY-MM
}

export function formatNumber(amount: number): string {
  const abs = Math.abs(amount);
  const formatted =
    abs >= 100000
      ? abs.toLocaleString("en-US", { maximumFractionDigits: 0 })
      : abs.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${amount < 0 ? "-" : ""}${formatted}`;
}

export function formatMoney(amount: number, currency: string): string {
  const { symbol } = CURRENCIES[currency] ?? CURRENCIES.USD;
  return `${symbol}${formatNumber(amount)}`;
}

export function prettyDate(dateISO: string): string {
  const [y, m, d] = dateISO.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

/** Expenses for a given month, newest first. */
export function expensesInMonth(all: Expense[], key: string): Expense[] {
  return all
    .filter((e) => monthKey(e.date) === key)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
}

export function totalSpent(list: Expense[]): number {
  return list.reduce((s, e) => s + e.amount, 0);
}

export interface CategoryTotal {
  category: Category;
  total: number;
  count: number;
  pct: number;
}

export function categoryTotals(list: Expense[]): CategoryTotal[] {
  const total = totalSpent(list);
  const map = new Map<CategoryId, { total: number; count: number }>();
  for (const e of list) {
    const cur = map.get(e.category) ?? { total: 0, count: 0 };
    cur.total += e.amount;
    cur.count += 1;
    map.set(e.category, cur);
  }
  return [...map.entries()]
    .map(([id, v]) => ({
      category: categoryById(id),
      total: v.total,
      count: v.count,
      pct: total > 0 ? (v.total / total) * 100 : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export interface DayTotal {
  date: string;
  label: string;
  total: number;
}

/** Last N days (ending today) with totals — for the bar chart. */
export function lastNDays(list: Expense[], n: number, end = new Date()): DayTotal[] {
  const out: DayTotal[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setDate(d.getDate() - i);
    const iso = todayISO(d);
    const total = list.filter((e) => e.date === iso).reduce((s, e) => s + e.amount, 0);
    out.push({ date: iso, label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), total });
  }
  return out;
}

/** Budget status for a month. */
export function budgetStatus(spent: number, budget: number): {
  pct: number;
  remaining: number;
  over: boolean;
  verdict: string;
} {
  if (budget <= 0) return { pct: 0, remaining: 0, over: false, verdict: "Set a monthly budget to track it here." };
  const pct = (spent / budget) * 100;
  const remaining = budget - spent;
  const over = spent > budget;
  let verdict: string;
  if (over) verdict = `Over budget by ${formatNumber(spent - budget)} — time to slow down.`;
  else if (pct >= 90) verdict = "Almost at your limit — spend carefully for the rest of the month.";
  else if (pct >= 70) verdict = "On track, but the month isn't over yet.";
  else verdict = "Comfortably within budget — nice work.";
  return { pct: Math.min(pct, 100), remaining, over, verdict };
}

/** Plain-English insights about this month's spending. */
export function insights(monthList: Expense[], prevMonthList: Expense[]): string[] {
  const out: string[] = [];
  const spent = totalSpent(monthList);
  if (monthList.length === 0) return ["No expenses yet this month — add your first one above."];
  const cats = categoryTotals(monthList);
  const top = cats[0];
  out.push(
    `Your biggest category is ${top.category.label} — ${top.pct.toFixed(0)}% of this month's spending (${top.count} expense${top.count > 1 ? "s" : ""}).`
  );
  const prev = totalSpent(prevMonthList);
  if (prev > 0) {
    const diff = ((spent - prev) / prev) * 100;
    if (diff > 5) out.push(`You're spending ${diff.toFixed(0)}% more than last month.`);
    else if (diff < -5) out.push(`You're spending ${Math.abs(diff).toFixed(0)}% less than last month — great progress.`);
    else out.push("Spending is roughly the same as last month.");
  }
  const days = new Set(monthList.map((e) => e.date)).size;
  if (days > 0) out.push(`Average ${formatNumber(spent / days)} per spending day across ${days} active day${days > 1 ? "s" : ""}.`);
  const small = monthList.filter((e) => e.amount <= 5);
  if (small.length >= 3) {
    const smallTotal = totalSpent(small);
    out.push(
      `${small.length} small purchases (≤ 5) add up to ${formatNumber(smallTotal)} — small leaks sink big budgets.`
    );
  }
  return out;
}

export function toCSV(list: Expense[]): string {
  const header = "Date,Description,Category,Amount";
  const rows = [...list]
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((e) => {
      const desc = `"${e.description.replace(/"/g, '""')}"`;
      return `${e.date},${desc},${categoryById(e.category).label},${e.amount}`;
    });
  return [header, ...rows].join("\n");
}

/** A realistic 3-week demo dataset (relative to today) so visitors can explore instantly. */
export function demoExpenses(): Expense[] {
  const now = Date.now();
  const day = 86400000;
  const at = (daysAgo: number, h = 12) => {
    const d = new Date(now - daysAgo * day);
    d.setHours(h, 0, 0, 0);
    return todayISO(d);
  };
  const seed: Array<[string, number, CategoryId, number]> = [
    ["Weekly groceries", 86.4, "food", 0],
    ["Coffee with friends", 9.5, "food", 0],
    ["Bus pass top-up", 32, "transport", 1],
    ["Electricity bill", 74.2, "bills", 2],
    ["New running shoes", 59.99, "shopping", 2],
    ["Lunch — ramen place", 14.75, "food", 3],
    ["Movie night", 22, "entertainment", 4],
    ["Pharmacy — vitamins", 18.5, "health", 5],
    ["Groceries — market", 54.3, "food", 6],
    ["Ride to airport", 27.8, "transport", 7],
    ["Internet bill", 45, "bills", 8],
    ["Book — Atomic Habits", 16.99, "shopping", 9],
    ["Takeaway pizza", 19.4, "food", 10],
    ["Gym membership", 29, "health", 11],
    ["Concert ticket", 48, "entertainment", 12],
    ["Groceries", 71.2, "food", 13],
    ["Taxi home", 11.6, "transport", 14],
    ["Water bill", 28.4, "bills", 15],
    ["Headphones", 39.99, "shopping", 16],
    ["Breakfast burrito", 7.25, "food", 17],
    ["Streaming subscription", 12.99, "entertainment", 18],
    ["Groceries — weekend", 63.8, "food", 19],
    ["Fuel", 41.5, "transport", 20],
  ];
  return seed.map(([description, amount, category, daysAgo], i) => ({
    id: `demo-${i}`,
    description,
    amount,
    category,
    date: at(daysAgo),
    createdAt: now - daysAgo * day - i,
  }));
}

"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CATEGORIES,
  CURRENCIES,
  CategoryId,
  Expense,
  Settings,
  budgetStatus,
  categoryById,
  categoryTotals,
  demoExpenses,
  expensesInMonth,
  formatMoney,
  insights,
  lastNDays,
  monthKey,
  monthLabel,
  prettyDate,
  toCSV,
  todayISO,
  totalSpent,
  uid,
} from "../lib/expenses";

const LS_KEY = "spendwise-data-v1";

interface Stored {
  expenses: Expense[];
  settings: Settings;
}

function loadStored(): Stored {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return { expenses: [], settings: { currency: "USD", monthlyBudget: 0 } };
    const parsed = JSON.parse(raw) as Stored;
    if (!Array.isArray(parsed.expenses)) return { expenses: [], settings: { currency: "USD", monthlyBudget: 0 } };
    return {
      expenses: parsed.expenses,
      settings: {
        currency: CURRENCIES[parsed.settings?.currency] ? parsed.settings.currency : "USD",
        monthlyBudget: Number(parsed.settings?.monthlyBudget) || 0,
      },
    };
  } catch {
    return { expenses: [], settings: { currency: "USD", monthlyBudget: 0 } };
  }
}

function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function prevMonthKey(key: string): string {
  return shiftMonth(key, -1);
}

export default function Home() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settings, setSettings] = useState<Settings>({ currency: "USD", monthlyBudget: 0 });
  const [loaded, setLoaded] = useState(false);
  const [viewMonth, setViewMonth] = useState(monthKey(todayISO()));
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<CategoryId>("food");
  const [date, setDate] = useState(todayISO());
  const [formError, setFormError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const stored = loadStored();
    setExpenses(stored.expenses);
    setSettings(stored.settings);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(LS_KEY, JSON.stringify({ expenses, settings }));
  }, [expenses, settings, loaded]);

  const monthList = useMemo(() => expensesInMonth(expenses, viewMonth), [expenses, viewMonth]);
  const prevList = useMemo(() => expensesInMonth(expenses, prevMonthKey(viewMonth)), [expenses, viewMonth]);
  const spent = totalSpent(monthList);
  const todaySpent = totalSpent(expenses.filter((e) => e.date === todayISO()));
  const cats = categoryTotals(monthList);
  const days = lastNDays(expenses, 14);
  const budget = budgetStatus(spent, settings.monthlyBudget);
  const monthInsights = insights(monthList, prevList);
  const isCurrentMonth = viewMonth === monthKey(todayISO());
  const maxDay = Math.max(1, ...days.map((d) => d.total));

  const filtered = monthList.filter((e) => {
    if (filterCat !== "all" && e.category !== filterCat) return false;
    if (search.trim() && !e.description.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  });

  function resetForm() {
    setDesc("");
    setAmount("");
    setCategory("food");
    setDate(todayISO());
    setEditingId(null);
    setFormError("");
  }

  function submitExpense(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!desc.trim()) return setFormError("Please add a short description (e.g. “Groceries”).");
    if (!amount || isNaN(amt) || amt <= 0) return setFormError("Please enter an amount greater than 0.");
    if (amt > 100000000) return setFormError("That amount looks too large — please check it.");
    if (!date) return setFormError("Please pick a date.");
    setFormError("");
    if (editingId) {
      setExpenses((prev) =>
        prev.map((x) =>
          x.id === editingId ? { ...x, description: desc.trim(), amount: amt, category, date } : x
        )
      );
      setNotice("Expense updated.");
    } else {
      setExpenses((prev) => [
        { id: uid(), description: desc.trim(), amount: amt, category, date, createdAt: Date.now() },
        ...prev,
      ]);
      setNotice("Expense added.");
    }
    resetForm();
    setTimeout(() => setNotice(""), 2500);
  }

  function startEdit(e: Expense) {
    setEditingId(e.id);
    setDesc(e.description);
    setAmount(String(e.amount));
    setCategory(e.category);
    setDate(e.date);
    setFormError("");
    document.getElementById("add-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function deleteExpense(id: string) {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
    if (editingId === id) resetForm();
  }

  function loadDemo() {
    if (expenses.length > 0 && !window.confirm("This adds 3 weeks of sample expenses to your list. Continue?")) return;
    setExpenses((prev) => [...demoExpenses(), ...prev]);
    setNotice("Sample data loaded — explore, then clear it when you're done.");
    setTimeout(() => setNotice(""), 4000);
  }

  function clearAll() {
    if (!window.confirm("Delete ALL expenses? This cannot be undone.")) return;
    setExpenses([]);
    resetForm();
    setNotice("All expenses cleared.");
    setTimeout(() => setNotice(""), 2500);
  }

  function exportCSV() {
    const blob = new Blob([toCSV(expenses)], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spendwise-expenses-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJSON() {
    const blob = new Blob([JSON.stringify({ settings, expenses }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spendwise-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function copySummary() {
    const lines = [
      `SpendWise — ${monthLabel(viewMonth)}`,
      `Total spent: ${formatMoney(spent, settings.currency)} across ${monthList.length} expenses`,
      ...cats.slice(0, 4).map((c) => `${c.category.icon} ${c.category.label}: ${formatMoney(c.total, settings.currency)} (${c.pct.toFixed(0)}%)`),
      settings.monthlyBudget > 0
        ? `Budget: ${formatMoney(settings.monthlyBudget, settings.currency)} — ${budget.over ? "over budget" : `${formatMoney(budget.remaining, settings.currency)} left`}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
    navigator.clipboard.writeText(lines).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  // Donut chart geometry
  const R = 70;
  const CIRC = 2 * Math.PI * R;
  let dashOffset = 0;
  const donutSegments = cats.map((c) => {
    const len = (c.pct / 100) * CIRC;
    const seg = { ...c, len, offset: dashOffset };
    dashOffset += len;
    return seg;
  });

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      {/* Header */}
      <header className="mb-8 text-center">
        <p className="text-sm font-semibold tracking-widest text-indigo-600 uppercase">💸 SpendWise</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Know exactly where your money goes
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-slate-600">
          Log spending in seconds, set a monthly budget, and see your habits in charts and plain-English
          insights. Free forever, no sign-up — everything stays in your browser.
        </p>
      </header>

      {notice && (
        <div className="mx-auto mb-6 max-w-2xl rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-center text-sm font-medium text-green-800">
          {notice}
        </div>
      )}

      {/* Settings row */}
      <section className="mb-6 flex flex-wrap items-end justify-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Currency
          <select
            value={settings.currency}
            onChange={(e) => setSettings({ ...settings, currency: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {Object.entries(CURRENCIES).map(([code, c]) => (
              <option key={code} value={code}>
                {code} — {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          Monthly budget ({CURRENCIES[settings.currency].symbol.trim() || settings.currency})
          <input
            type="number"
            min={0}
            step="any"
            placeholder="e.g. 500"
            value={settings.monthlyBudget || ""}
            onChange={(e) => setSettings({ ...settings, monthlyBudget: Number(e.target.value) || 0 })}
            className="w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadDemo}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            ✨ Load sample data
          </button>
          <button
            onClick={exportCSV}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            ⬇ CSV
          </button>
          <button
            onClick={exportJSON}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            💾 Backup JSON
          </button>
          <button
            onClick={clearAll}
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
          >
            🗑 Clear all
          </button>
        </div>
      </section>

      {/* Add expense form */}
      <section id="add-form" className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">{editingId ? "✏️ Edit expense" : "➕ Add an expense"}</h2>
        <form onSubmit={submitExpense} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <input
            type="text"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="What did you spend on? e.g. Groceries"
            maxLength={80}
            className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={`Amount (${CURRENCIES[settings.currency].symbol.trim()})`}
            className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryId)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm"
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.label}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            max={todayISO()}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
            >
              {editingId ? "Save" : "Add"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-600"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
        {formError && <p className="mt-2 text-sm font-medium text-red-600">{formError}</p>}
        <p className="mt-2 text-xs text-slate-500">
          Tip: log expenses the moment you spend — it takes 5 seconds and the charts do the rest.
        </p>
      </section>

      {/* Month navigation */}
      <div className="mb-4 flex items-center justify-center gap-3">
        <button
          onClick={() => setViewMonth(shiftMonth(viewMonth, -1))}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Prev
        </button>
        <h2 className="min-w-44 text-center text-xl font-bold text-slate-900">{monthLabel(viewMonth)}</h2>
        <button
          onClick={() => setViewMonth(shiftMonth(viewMonth, 1))}
          disabled={isCurrentMonth}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          Next →
        </button>
        {!isCurrentMonth && (
          <button
            onClick={() => setViewMonth(monthKey(todayISO()))}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-sm font-semibold text-indigo-700"
          >
            This month
          </button>
        )}
      </div>

      {/* Stat cards */}
      <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Spent in {monthLabel(viewMonth).split(" ")[0]}</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">{formatMoney(spent, settings.currency)}</p>
          <p className="mt-1 text-xs text-slate-500">
            {monthList.length} expense{monthList.length === 1 ? "" : "s"} this month
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Spent today</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">{formatMoney(todaySpent, settings.currency)}</p>
          <p className="mt-1 text-xs text-slate-500">Keep today under control, the month follows.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Daily average (this month)</p>
          <p className="mt-1 text-3xl font-extrabold text-slate-900">
            {monthList.length > 0
              ? formatMoney(spent / new Set(monthList.map((e) => e.date)).size, settings.currency)
              : formatMoney(0, settings.currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Per day you actually spent</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-slate-500">Top category</p>
          <p className="mt-1 truncate text-2xl font-extrabold text-slate-900">
            {cats.length > 0 ? `${cats[0].category.icon} ${cats[0].category.label}` : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {cats.length > 0
              ? `${formatMoney(cats[0].total, settings.currency)} · ${cats[0].pct.toFixed(0)}% of spending`
              : "Add an expense to see it here"}
          </p>
        </div>
      </section>

      {/* Budget bar */}
      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">🎯 Monthly budget</h2>
          {settings.monthlyBudget > 0 ? (
            <p className="text-sm font-semibold text-slate-700">
              {formatMoney(spent, settings.currency)} of {formatMoney(settings.monthlyBudget, settings.currency)}
              {budget.over ? (
                <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">OVER BUDGET</span>
              ) : (
                <span className="ml-2 text-slate-500">
                  · {formatMoney(budget.remaining, settings.currency)} left
                </span>
              )}
            </p>
          ) : (
            <p className="text-sm text-slate-500">No budget set — add one above to track it here.</p>
          )}
        </div>
        {settings.monthlyBudget > 0 && (
          <>
            <div className="mt-3 h-4 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full transition-all ${budget.over ? "bg-red-500" : budget.pct >= 90 ? "bg-amber-500" : "bg-emerald-500"}`}
                style={{ width: `${budget.pct}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-slate-600">
              {budget.pct.toFixed(0)}% used · {budget.verdict}
            </p>
          </>
        )}
      </section>

      {/* Charts */}
      <section className="mb-6 grid gap-4 lg:grid-cols-2">
        {/* Donut */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">🍩 Spending by category</h2>
          {cats.length === 0 ? (
            <p className="mt-6 text-center text-sm text-slate-500">No expenses this month yet.</p>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-6">
              <svg width="180" height="180" viewBox="0 0 180 180" className="shrink-0 -rotate-90">
                <circle cx="90" cy="90" r={R} fill="none" stroke="#e2e8f0" strokeWidth="28" />
                {donutSegments.map((s) => (
                  <circle
                    key={s.category.id}
                    cx="90"
                    cy="90"
                    r={R}
                    fill="none"
                    stroke={s.category.color}
                    strokeWidth="28"
                    strokeDasharray={`${Math.max(s.len - 2, 0)} ${CIRC - Math.max(s.len - 2, 0)}`}
                    strokeDashoffset={-s.offset}
                  />
                ))}
                <text x="90" y="86" textAnchor="middle" transform="rotate(90 90 90)" className="fill-slate-900 text-lg font-bold">
                  {formatMoney(spent, settings.currency)}
                </text>
                <text x="90" y="106" textAnchor="middle" transform="rotate(90 90 90)" className="fill-slate-500 text-xs">
                  this month
                </text>
              </svg>
              <ul className="min-w-44 flex-1 space-y-2">
                {cats.map((c) => (
                  <li key={c.category.id} className="flex items-center gap-2 text-sm">
                    <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: c.category.color }} />
                    <span className="flex-1 truncate font-medium text-slate-700">
                      {c.category.icon} {c.category.label}
                    </span>
                    <span className="font-bold text-slate-900">{c.pct.toFixed(0)}%</span>
                    <span className="w-20 text-right text-slate-500">{formatMoney(c.total, settings.currency)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Daily bars */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">📊 Last 14 days</h2>
          <div className="mt-4 flex h-40 items-end gap-1.5">
            {days.map((d) => (
              <div key={d.date} className="group relative flex h-full flex-1 flex-col items-center justify-end">
                <span className="pointer-events-none absolute -top-1 hidden rounded bg-slate-900 px-2 py-1 text-[10px] font-semibold whitespace-nowrap text-white group-hover:block">
                  {d.label}: {formatMoney(d.total, settings.currency)}
                </span>
                <div
                  className={`w-full rounded-t ${d.total > 0 ? "bg-indigo-500" : "bg-slate-100"}`}
                  style={{ height: `${Math.max((d.total / maxDay) * 100, d.total > 0 ? 4 : 2)}%` }}
                  title={`${d.label}: ${formatMoney(d.total, settings.currency)}`}
                />
                <span className="mt-1 text-[9px] text-slate-400">{d.label.split(" ")[0]}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Highest day: {formatMoney(Math.max(...days.map((d) => d.total)), settings.currency)} · Hover a bar for
            the exact amount.
          </p>
        </div>
      </section>

      {/* Insights */}
      <section className="mb-6 rounded-2xl border border-indigo-100 bg-indigo-50 p-5 shadow-sm">
        <h2 className="text-lg font-bold text-indigo-900">💡 What your spending says</h2>
        <ul className="mt-3 space-y-2">
          {monthInsights.map((tip, i) => (
            <li key={i} className="flex gap-2 text-sm text-indigo-900">
              <span>•</span>
              <span>{tip}</span>
            </li>
          ))}
        </ul>
        <button
          onClick={copySummary}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
        >
          {copied ? "✅ Copied!" : "📋 Copy month summary"}
        </button>
      </section>

      {/* Expense list */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">🧾 Expenses — {monthLabel(viewMonth)}</h2>
          <div className="flex flex-wrap gap-2">
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search expenses…"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="mt-6 text-center text-sm text-slate-500">
            {monthList.length === 0
              ? "Nothing here yet — add your first expense above, or load the sample data to explore."
              : "No expenses match this filter."}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {filtered.map((e) => {
              const cat = categoryById(e.category);
              return (
                <li key={e.id} className="flex items-center gap-3 py-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${cat.soft}`}>
                    {cat.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{e.description}</p>
                    <p className="text-xs text-slate-500">
                      {prettyDate(e.date)} · {cat.label}
                    </p>
                  </div>
                  <p className="shrink-0 font-bold text-slate-900">{formatMoney(e.amount, settings.currency)}</p>
                  <button
                    onClick={() => startEdit(e)}
                    className="shrink-0 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => deleteExpense(e.id)}
                    className="shrink-0 rounded-lg border border-red-200 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {filtered.length > 0 && (
          <p className="mt-4 border-t border-slate-100 pt-3 text-right text-sm font-bold text-slate-900">
            Total shown: {formatMoney(totalSpent(filtered), settings.currency)}
          </p>
        )}
      </section>

      {/* How it works / privacy */}
      <section className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-900">⚡ 5-second logging</h3>
          <p className="mt-1 text-sm text-slate-600">
            Description, amount, category, date — done. No accounts, no forms, no friction.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-900">🔒 Private by design</h3>
          <p className="mt-1 text-sm text-slate-600">
            Your expenses live only in your browser (localStorage). Nothing is uploaded or tracked — ever.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-900">📈 See the pattern</h3>
          <p className="mt-1 text-sm text-slate-600">
            Category charts, daily bars and plain-English insights show you where the money actually goes.
          </p>
        </div>
      </section>

      <footer className="mt-10 text-center text-xs text-slate-400">
        SpendWise — built with Next.js, React, TypeScript &amp; Tailwind CSS. Free, open source, no sign-up.
      </footer>
    </main>
  );
}

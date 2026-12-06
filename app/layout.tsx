import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SpendWise — Personal Expense Tracker with Budgets & Charts",
  description:
    "A free personal expense tracker: log spending in seconds, set a monthly budget, see where your money goes with category charts, daily bars and plain-English insights. No sign-up, 100% client-side — your data never leaves your browser.",
  keywords: [
    "expense tracker",
    "personal finance tracker",
    "budget tracker",
    "spending tracker",
    "money tracker",
    "expense manager",
    "budget planner",
  ],
  openGraph: {
    title: "SpendWise — Personal Expense Tracker with Budgets & Charts",
    description:
      "Log spending in seconds, set a monthly budget, and see exactly where your money goes — charts, insights and CSV export. Free, no sign-up.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}

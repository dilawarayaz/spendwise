# SpendWise — Personal Expense Tracker with Budgets & Charts

Know exactly where your money goes. **SpendWise** is a free, privacy-first personal expense tracker: log spending in seconds, set a monthly budget, and see your habits in charts and plain-English insights. No sign-up, no server — everything stays in your browser.

## ✨ Features

- **5-second expense logging** — description, amount, category, date; edit or delete any entry
- **Monthly budget tracker** — progress bar with colour-coded warnings (green → amber → red) and a plain-English verdict
- **Category donut chart** — SVG donut showing where your money goes, with per-category totals and percentages
- **Last-14-days bar chart** — daily spending bars with hover tooltips
- **Plain-English insights** — biggest category, month-over-month change, average per spending day, small-purchase leak detector
- **Month navigation** — browse any past month, filter by category, search expenses
- **6 currencies** — USD, EUR, GBP, PKR, INR, AED
- **Export & backup** — download expenses as CSV or a full JSON backup
- **Sample data mode** — one click loads 3 weeks of realistic demo expenses to explore
- **Private by design** — all data lives in `localStorage`; nothing is ever uploaded

## 🛠 Tech Stack

- **Next.js 14** (App Router) + **React 18**
- **TypeScript**
- **Tailwind CSS**
- Fully client-side — no API keys, no backend, no database

## 🚀 Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 📦 Build

```bash
npm run build
npm start
```

## 🌐 Live Demo

https://spendwise-dilawars-projects-825d5766.vercel.app/

> Note: if the bare domain above is taken, the live deployment is at the team-scoped Vercel URL listed in the repository description.

## 📄 License

MIT — free to use and modify.

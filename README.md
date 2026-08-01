# Finance Tracker

A production-quality personal finance tracking web application built with Next.js 15, TypeScript, Prisma, and PostgreSQL.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** TailwindCSS v4 + shadcn/ui + Lucide Icons
- **Database:** PostgreSQL + Prisma ORM
- **Auth:** Better Auth (Google + Email)
- **Charts:** Recharts
- **Forms:** React Hook Form + Zod
- **Animations:** Framer Motion
- **PWA:** Service Worker + Web Manifest

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL database (local or Supabase)

### Setup

```bash
npm install
cp .env.example .env
# Edit DATABASE_URL, BETTER_AUTH_SECRET, etc.

npm run db:push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Features

### Phase 1 — Core
- Authentication (Email + Google OAuth)
- Bank accounts CRUD with auto balance tracking
- Transactions (Income, Expense, Transfer, Investment, Loan, Refund)
- Default accounts (HDFC, BOB, Jupiter, Slice, IOB)
- 21 default categories
- Dark/Light mode

### Phase 2 — Analytics & Planning
- **Dashboard:** Income, expenses, savings, net worth, emergency fund widgets
- **Charts:** Daily spending, category pie, monthly trend, net worth, allocation
- **Transfers:** Account-to-account with linked transactions
- **Salary Flow:** Smart salary distribution wizard (HDFC → Jupiter/BOB/Slice)
- **Budgets:** Monthly limits with progress bars and exceeded alerts
- **Reports:** Monthly, yearly, category, cash flow, net worth, account reports
- **Export:** CSV download + Print/PDF via browser

### Phase 3 — Wealth Management
- **Investments:** Mutual Funds, Stocks, Crypto, Bonds, Gold portfolios
- Portfolio allocation charts, gain/loss tracking
- **Loans:** EMI tracking with auto-generated amortization schedule
- **Goals:** Savings targets with progress tracking and achievement notifications

### Phase 4 — Polish
- **Global Search:** ⌘K search across transactions, accounts, investments, loans
- **Notifications:** Budget exceeded, goal achieved, EMI/SIP reminders
- **PWA:** Installable app with offline caching
- **Animations:** Framer Motion page transitions and stagger effects
- **Settings:** Profile, theme, currency, language, data export

## Project Structure

```
src/
├── app/(app)/          # Authenticated routes
├── app/(auth)/         # Login/register
├── app/api/            # Auth + CSV export
├── components/
│   ├── ui/             # shadcn components
│   ├── charts/         # Recharts wrappers
│   └── layout/         # Sidebar, nav, search, notifications
├── features/           # Domain modules
│   ├── accounts/
│   ├── transactions/
│   ├── analytics/
│   ├── budgets/
│   ├── investments/
│   ├── loans/
│   ├── goals/
│   ├── reports/
│   └── settings/
└── lib/                # Auth, DB, validators, constants
```

## Deployment

1. Push to GitHub
2. Import to Vercel
3. Add Supabase PostgreSQL connection strings
4. Set environment variables from `.env.example`
5. Run `npm run db:push` against production DB

## Future-Ready Placeholders

- AI Insights
- Voice expense entry
- Receipt OCR
- CSV import
- Push notifications (web)

## License

Private — Personal use only.

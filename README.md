# HDFC Statement Preview

A privacy-first, mobile-friendly Next.js web app to preview HDFC Bank `.txt` statements directly in your browser and inspect **day-wise spent, credit, debit, net cash flow, and closing balances**.

> **100% Client-Side Privacy:** Your statement file is parsed locally in your browser. No transaction data, account numbers, or files are uploaded to any server.

## Features

- **Multi-Format HDFC `.txt` Support:** Handles fixed-width space-aligned exports (with wrapped multi-line narrations), NetBanking padded comma-delimited `.txt`, tab-delimited, pipe-delimited, and semicolon-delimited statements.
- **Day-Wise Summary:** Groups transactions by calendar day showing total Spent (Debit), Credited, Net Flow, transaction counts, and Closing Balance, with tap-to-expand transaction details.
- **Interactive Charts:** Day-wise Debit vs Credit bar chart and End-of-Day Closing Balance trend line.
- **Filters & Insights:** Search by narration, merchant, UPI ID, or reference number; filter by Debit/Credit, category, and date range; inspect category and top counterparty breakdowns.
- **Mobile-First & Installable PWA:** Native-feeling mobile banking layout with bottom tab navigation, slide-up filter sheet, offline service worker (`public/sw.js`), Web App Manifest, and `.txt` file handler support.
- **Export:** Download the computed day-wise summary as a `.csv` file.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser, drop your HDFC `.txt` statement file (or load one of the built-in synthetic sample statements), and explore your summary.

## Build & Lint

```bash
npm run lint
npm run build
```

## Deploy on Vercel

1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Keep the default Next.js framework settings (no environment variables required) and click **Deploy**.

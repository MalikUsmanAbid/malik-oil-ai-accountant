# Malik Oil Accountant

![Illustrated accounting project banner](assets/project-banner.png)

A local-first accounting pilot for a small business. It provides reviewable drafts for sales, expenses, purchases, receipts, and payments, with a local ledger and optional AI-assisted interpretation.

## What it includes

- Local SQLite ledger with explicit draft review and posting steps.
- Sales, expenses, purchases, customer receipts, supplier payments, reversals, and period summaries.
- Stock and production records kept separate from financial postings.
- Local bill text extraction for images and digital PDFs.
- Optional Gemini integration. A selected prompt and related context may be sent to Google when the user opts in.
- Initial PostgreSQL schema migration for future development; the running app still uses SQLite.

The AI is an assistant for interpreting requests. It is not the ledger and must not silently post transactions or invent missing values.

## Run locally

Requires Node.js 24 or later.

```bash
npm install
npm start
```

Open `http://127.0.0.1:3000`. Run `npm test` to run the included Node test suite.

## Status and privacy

This is a single-computer pilot, not production accounting software. Multi-user accounts, shared deployment, production stock valuation, complete profit reporting, and store integration are not implemented. Review accounting and tax requirements with a qualified professional before relying on its reports.

Set `GEMINI_API_KEY` in your environment to enable the optional provider. Never commit credentials, database files, or real business records. This public repository does not include the local database or environment file.

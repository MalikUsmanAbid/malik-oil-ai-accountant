# Build Roadmap

## Phase 1 --- Foundation

-   Create responsive Next.js application.
-   Set up PostgreSQL schema and migrations.
-   Add individual login and role-based access.
-   Add audit log.
-   Build Malik Oil green/gold/white interface.
-   Add secure environment-variable handling.

**Acceptance:** 2--3 users can sign in with separate permissions;
unauthorized users cannot access private records.

## Phase 2 --- Core accounting

-   Daily consolidated sales entry.
-   Expense entry.
-   Purchases and supplier records.
-   Customer/supplier ledgers.
-   Cashbook and bankbook.
-   Draft, approval, posting, and correction workflow.
-   Date and category filters.

**Acceptance:** A confirmed daily combined sale is saved without an
invented product split. Every posted journal entry balances.

## Phase 3 --- Documents

-   Private document upload inbox.
-   Receipt/bill image and PDF handling.
-   OCR/extraction into draft fields.
-   Duplicate detection.
-   Confidence indicators and source preview.
-   User correction and confirmation.

**Acceptance:** Extracted values never post automatically; the user sees
the original document and editable fields first.

## Phase 4 --- Reports and exports

-   Daily and monthly sales summaries.
-   Purchases and expense summaries.
-   Customer and supplier ledgers.
-   Cash/bank summaries.
-   Stock reports when stock data is available.
-   Profit/loss report with completeness warnings.
-   Excel and PDF exports.
-   Interactive charts.

**Acceptance:** Every report is generated from saved records and shows
its date range and missing-data warnings.

## Phase 5 --- AI chat

-   Server-side AI provider adapter.
-   Gemini integration for structured action proposals.
-   Roman Urdu, Urdu, and English prompts.
-   Tool/action schemas with strict validation.
-   Chat history.
-   Missing-information questions.
-   Human confirmation before posting.
-   Provider fallback configuration.

**Acceptance:** AI can interpret test phrases but cannot post
unsupported or fabricated data.

## Phase 6 --- Voice and mobile refinement

-   Speech-to-text.
-   Transcript correction.
-   Optional text-to-speech.
-   Mobile-first responsive layouts.
-   Optional offline draft queue with conflict handling.

**Acceptance:** Voice input follows the same validation and approval
flow as typed input.

## Phase 7 --- Store integration and deployment

-   Review existing Malik Oil store integration requirements.
-   Import eligible online orders through a secure API.
-   Prevent duplicate imports.
-   Reflect cancellations and refunds as linked accounting events.
-   Configure backups, monitoring, and restore tests.
-   Deploy and test on laptop and mobile.

**Acceptance:** Online orders are imported once, and cancelled/refunded
orders are represented correctly without deleting history.

## Suggested initial data tables

-   `users`
-   `roles`
-   `customers`
-   `suppliers`
-   `products`
-   `transactions`
-   `transaction_lines`
-   `journal_entries`
-   `journal_lines`
-   `payments`
-   `inventory_movements`
-   `production_batches`
-   `documents`
-   `ai_proposals`
-   `audit_events`

Finalize the schema only after reviewing the actual business workflow.
Do not assume the owner currently has product-wise daily sales,
cash/credit splits, or complete bill records.

## First milestone

Build login, daily consolidated sales entry, expense entry, and the
approval/audit flow before implementing advanced AI features.

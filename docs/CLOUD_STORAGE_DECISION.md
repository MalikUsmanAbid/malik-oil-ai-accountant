# Malik Oil cloud storage decision

Checked 2026-12-23 against official Neon and Supabase documentation.

## Selected pilot provider

Use Neon Free for the initial PostgreSQL pilot.

- Neon Free includes 1 GB storage per project, 100 compute hours monthly, and 5 GB monthly egress.
- Compute scales to zero after five idle minutes. Free includes up to six hours of restore history and one manual snapshot.
- Neon Free has no scheduled backups. When its compute allowance runs out, the project cannot accept connections until the allowance resets.
- Supabase Free has 500 MB per project, may pause after a week of insufficient activity, and has no automatic daily database backups.

Neon is the better free pilot because it has twice the storage and short restore history. Neither Free plan is the only backup needed for live accounting.

## Backup plan

Keep a PostgreSQL export on the Malik Oil laptop and a separate Google Drive copy. Scheduling, retention, and restore checks remain to be implemented. Uploaded bill contents should remain in PostgreSQL if they must be included in database exports.

## PostgreSQL schema

The prepared migration is at migrations/neon/001_accounting_schema.sql. It covers drafts, journals, journal lines, products, stock movements, events, conversations, documents, chat messages, and document links.

The schema is applied to the new Neon Free project. It was verified with 12 expected tables and migration version 001_accounting_schema. An initial manual snapshot was created.

## Current app and data

The old Neon project named Accountant was confirmed empty and deleted at the owner's request. A replacement Neon Free project named Malik Oil Accountant was created in Singapore with PostgreSQL 17 and database malik_oil.

The app still uses local SQLite. The PostgreSQL application data layer and a connection configuration remain unfinished. No accounting records have been copied to the cloud. Verify the accountant's opening balances and ledgers before migrating real records.

No paid subscription was created.

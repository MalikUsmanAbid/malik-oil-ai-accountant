# Accounting and Data Integrity Rules

## 1. Source of truth

PostgreSQL records and deterministic accounting services are the source
of truth. Chat history and model output are not accounting records.

## 2. Consolidated daily sales

The currently available daily sales input is one combined total covering
all products, including Sarson oil, Canola oil, Alsi oil, Wanda, Sabun,
and other items.

Store it as a consolidated daily sales summary. Do not create
product-wise sales lines from it.

Unless the owner supplies a split, keep these fields unknown: -
Product-wise amounts - Cash sales - Credit sales - Customer-level
sales - Item quantities

Do not assume missing values are zero.

## 3. Transaction lifecycle

Every AI-assisted transaction follows this lifecycle:

1.  Draft proposal
2.  Validation
3.  User preview
4.  Authorized confirmation
5.  Posted transaction
6.  Audit event

If required information is missing, keep the proposal as a draft and ask
one clear question.

## 4. Corrections

Never silently overwrite a posted transaction. Use a reversal or
correction entry linked to the original transaction, with: - User who
requested the correction - User who approved it - Timestamp - Reason -
Original transaction reference - Correcting transaction reference

## 5. Profit reporting

Do not call sales minus expenses "net profit" unless the cost of goods
sold and all relevant expenses are correctly accounted for.

A reliable profit calculation needs appropriate purchase/production
costs, inventory movements, wastage, returns, and expense treatment. If
inputs are incomplete, label the report as partial and clearly list what
is missing.

## 6. Inventory and production

Keep separate records for: - Raw seeds/materials - Finished oil -
Khal/by-products - Packaging - Other saleable goods

Do not assume kilograms equal litres. Maintain confirmed
product-specific conversion factors where needed.

For expeller production, record inputs, outputs, wastage, and allocated
costs only when measured or confirmed. Do not invent yield percentages.

## 7. Double-entry and auditability

Use double-entry accounting for posted financial transactions. Every
journal entry must balance. Maintain an audit trail for create, approve,
post, reverse, export, and permission changes.

## 8. Roles

Suggested roles: - Owner/Admin: full access and approval authority -
Accountant: create and review records; posting rights as granted -
Staff: limited entry and document-upload permissions

Use individual logins. Never share one account among all users.

## 9. Security

-   Keep API keys and database credentials on the server.
-   Enforce role-based access on every server action.
-   Use encrypted transport and secure password handling.
-   Back up the database and periodically test restoration.
-   Restrict uploaded documents to authorized users.
-   Do not expose confidential business data in public links.
-   Require explicit confirmation for posting, reversing, exporting
    sensitive data, or changing permissions.

## 10. Reports

Reports should state: - Date range - Data source and verification
status - Included and excluded transaction categories - Missing
information - Whether figures are final or provisional

Excel/PDF exports must be generated from database records, not from
numbers invented by the AI.

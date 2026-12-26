# AI Model Strategy --- Malik Oil AI Accountant

## Recommended starting point

Use **Gemini 3.8 Flash (`gemini-3.8-flash`)** as the initial model to
prototype chat interpretation and structured action proposals, subject
to account availability and current API limits.

Official pricing and tier information:
https://ai.google.dev/gemini-api/docs/pricing

Google's published free tier is limited and states that submitted
content may be used to improve its products. Therefore:

-   Use synthetic/demo data while testing the free tier.
-   Do not send real customer names, phone numbers, addresses, supplier
    details, account credentials, or confidential financial records to a
    free-tier model.
-   Before real business data is processed, review the provider's
    current data-use terms and select an appropriate protected
    arrangement.
-   Recheck model names, availability, quotas, and pricing before
    deployment; these can change.

## Provider architecture

Do not hard-code the application to one model vendor. Create a
server-side `AIProvider` interface so providers can be changed without
rewriting accounting logic.

Suggested operations: - `interpretMessage(message, context)` --- returns
a proposed structured action - `extractDocument(file)` --- returns
extracted fields with confidence and source references -
`summarizeReport(reportData)` --- explains figures already calculated by
the application

The model must return structured JSON matching a validated schema.
Reject malformed or unsupported output.

## Model responsibilities

The model may: - Understand Urdu, Roman Urdu, and English requests. -
Identify the likely action: record sale, record expense, add purchase,
find ledger, or prepare report. - Ask for missing required details. -
Extract candidate fields from a bill or receipt. - Explain verified
figures supplied by the application. - Prepare a proposed Excel/PDF
report request.

The model must not: - Calculate or invent the authoritative account
balance. - Invent a product-wise split from a combined daily sale. -
Guess cash/credit allocation, dates, quantities, prices, tax, or
customer identity. - Post, delete, or alter a transaction without
authorized confirmation. - Claim that a file was saved or a transaction
was posted unless the application confirms success.

## Deterministic accounting layer

All arithmetic and posting must happen in application code and database
transactions: - Money stored as integer paisa or a fixed-precision
decimal type, never floating-point. - Totals, balances, inventory
valuation, and profit calculated by tested accounting services. - AI
receives only the minimum necessary, permission-filtered data. - Every
proposed action is validated against business rules before it can be
confirmed.

## Backup provider

A second provider such as Groq may be evaluated later as a backup. Do
not select a model solely by speed or a "free" label. Before enabling
it, verify its current supported model IDs, free-tier limits,
data-retention terms, regional availability, and
structured-output/tool-calling support.

## Voice

Treat voice as an input/output layer, not as a separate accounting
authority: 1. Speech-to-text produces a transcript. 2. The transcript is
shown to the user for correction. 3. The AI interprets the corrected
text. 4. The application previews the proposed accounting action. 5. An
authorized user confirms it.

## Minimum test set

Test at least these phrases: - `Aaj ki total sale 35,000 rupay hai.` -
`Aaj 5,000 rupay ka kharcha hua.` -
`Pichlay mahine ki total sales report dikhao.` -
`Mujhe customer ka ledger dikhao.` (AI must ask which customer if
unclear.) - `Sarson aur canola ki sale alag alag batao.` (If only a
consolidated total exists, AI must explain that the breakdown is
unavailable.) - `Is receipt ko expense mein add karo.` (Must show
extracted details and ask for confirmation.)

## Official reference

Gemini API pricing and free-tier terms:
https://ai.google.dev/gemini-api/docs/pricing

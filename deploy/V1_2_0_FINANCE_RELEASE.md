# HatchTrack v1.2.0 — finance release checklist
Candidate only. Never apply this migration or promote the preview until the following gates pass.

## Initial configuration for Venkat Hatchery
The owner confirmed no historical expenses, personal investments or profit withdrawals. Use the historical setup mode: zero opening cash and zero opening shares, start at the earliest customer receipt, reconcile the net receipt total against the actual bank balance. Do not create fictitious entries to make the balance match. If a discrepancy exists, identify the real transaction before activation. All preexisting customer receipts/refunds are reused, not copied. The advanced setup supports a later cut-off and real carried-forward values; any change to pre-cutoff receipt history is blocked.

## Accounting
Single account, no cash wallet, no payment method selection or receipt files. Each debit, investment, personal expense, reimbursement and withdrawal is separately classified. Profit is the operating surplus before distributions. Split 50/50; odd paise remainder assigned to Sasi. A negative share after a genuine correction remains visible. Withdrawals are capped by positive remaining share and available bank balance after reimbursements/reserve. Full settlement checks the exact previewed partner amounts on the server. No bank transfer is initiated.

Customer receipts use the existing payment correction workflow and its audit. After activation, batch deletion with receipts is blocked, including deletion of its parent customer. Finance writes are serialized by the existing shared guard and use a unique request key or expected edit version. Transaction corrections preserve before/after audit records.

## Recovery
Finance opening, creation and correction events are queued atomically in the existing backup outbox and stored as RAW JSON in Update History. Existing payment/batch events retain the receipt ledger. No new spreadsheet tab is required. Validate a complete replay against an isolated workbook and database before production; the backup worker must be stopped during recovery. Never reconnect an older restored outbox to a newer remote history without reconciliation. A finance audit is not a substitute for the database backup.

## Reporting
Date-filtered statements, opening/closing balance, credits, debits, expenses, withdrawals, and Excel-compatible CSV are implemented. Print uses the browser print dialog (Save PDF where available). Native XLSX/PDF generation, monthly closing and closed-period adjustment workflow, dedicated finance push notifications, analytics charts and production recovery validation remain outstanding. In-app low-funds warnings are not push notifications.

## Gates
- Candidate CI lint, frontend/backend tests and production build.
- Verify finance migrations twice against disposable MySQL and an isolated fresh production restore; compare existing data.
- Exercise partial collections, refunds, historical setup, correction, paid-batch deletion protection, duplicate requests, individual withdrawal, full settlement, reimbursements, and report sums. Test concurrent writes and stale client previews.
- Check authorization/CSRF, mobile form usability and protected preview API against isolated backend (preview currently uses production API; do not write).
- Verify Google Sheets event replay and backup restoration. No production migration, merge, or deployment before these gates.

## Delivery with outstanding payment
Owner may approve delivery after positive partial collection, with explicit confirmation. Admin must settle payment first (previous waiver remains valid). Delivery status stays independent of payment status. Record approval in existing payment audit and recovery history, retain outstanding amount in the customer and batch views, and collect later through existing receipt endpoint. Do not create a finance credit for unpaid amounts. No additional schema migration required.

## Simplified transaction scope (owner request)
New manual transactions limited to business expenses and partner share withdrawals. No investments, personal expenses or reimbursements can be created through the UI or API. Historical types remain readable, included in balance calculations and correctable if already present; no records deleted. Customer credits/refunds remain automatic. No schema change. Retain withdrawal limits, reserve, full settlement, audit, statements and bank reconciliation.

## Reserve-aware profit distribution
Live preview and server use the same integer-paise/equal-retention policy. Retain equal amounts from remaining positive partner shares where possible, cap at each remaining share, shift any excess retention to the other partner; odd retained paise assigned to Sasi where possible. Only actual payouts are ledger debits. Retained amounts remain unpaid shares and may be distributed later. Server recomputes and rejects stale payout preview. No schema change.

## Reserve settlement and simplified presentation
Reserve settlement distributes only actual available cash above the selected bank reserve, reducing positive remaining partner shares equally where possible (capped at each share, odd paise deterministic). Both sides validate the preview, and stale payout amounts are rejected. UI updates payouts and remaining bank balance while typing, requires renewed confirmation when inputs or refreshed figures change, and shows errors beside the form. Refunds are hidden when zero, not discarded; historical financial data remains included. The full statement and bank reconciliation are expandable. No new schema changes.

## Owner-only finance permission update
All finance APIs and pages, aggregate payment history, expenses, withdrawals, reserves, corrections and reports require OWNER. Partial payment at registration, installment collection (including outstanding balance payoff), and delivery recording (including fully paid delivery) require OWNER. Admin may still mark a completely unpaid batch fully paid using existing registration/edit, view per-customer payment status, and perform normal incubation/candling/clearance. No schema change. UI hides owner actions and API checks are authoritative.

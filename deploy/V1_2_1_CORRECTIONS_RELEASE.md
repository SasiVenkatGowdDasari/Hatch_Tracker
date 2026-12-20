# v1.2.1 — correction menu, Day 0 schedule and reversible discounts

- Owner can correct eggs and money; OWNER and ADMIN can correct dates, candling and hatch counts. Existing status/delivery restrictions remain in force.
- Placement is Day 0. Existing +10 and +21 calculations are unchanged; Day 22, Day 23 and later delivery after hatching/clearance remain supported.
- Owner discount sets an absolute amount below the gross bill, optionally with an actual receipt, with reason, confirmation and stale-state checking. A reversed discount restores pending money; subsequent collection is separate or can be recorded atomically with the reversal.
- Existing payments.waived_amount stores the discount for non-WAIVED bills (full waivers still use WAIVED). Existing payment audit JSON stores before/after data; hatch corrections are isolated by HATCH_COUNT and mirrored to recovery history.
- No SQL schema migration required. Discount is noncash; finance uses actual receipt and refund dates only. Current discounts are not a date-filtered expense.
- Before deployment: candidate CI frontend lint/test/build and backend integration tests; fresh production SQL backup with restore verification; inspect existing payments schema for constraints; backend first then frontend; validate health and role/discount workflows on disposable data. Avoid test writes to production customers. Prior backend versions cannot safely edit discounted bills: do not blindly downgrade after discounts are stored.

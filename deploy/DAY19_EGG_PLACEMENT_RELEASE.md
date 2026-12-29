# Day 19 egg placement
- Keep placement/start as Day 0, calculate the active batch day in IST, show green badges in customer lists, batch details and batch register.
- New nullable date stores physical confirmation. Day 19 and later only, candled batch with veined eggs only; no change to occupied slots, amounts, or lifecycle status. Both OWNER and ADMIN may confirm. Existing hatched/delivered batches remain historical.
- A distinct dashboard reminder follows the existing two-day upcoming window and remains overdue until confirmed or hatched. Push reminders follow the existing Hatching notification preference and daily reminder time.
- The recovery outbox includes the confirmation date in the existing Update History extra JSON cell; existing workbook columns are unchanged.

## Release procedure
1. Verify candidate CI and take a recoverable database backup.
2. Use the TiDB schema administrator to run database/migrations/MODULE18_DAY19_EGG_PLACEMENT.sql once. Verify with SHOW COLUMNS FROM incubation_batches LIKE 'eggs_placed_down_date'; expected DATE, nullable. Do not grant the application account schema privileges.
3. Only after the column exists, merge/deploy backend, verify health, then frontend. Never drop the column during rollback; it preserves already recorded confirmations.
4. Test on disposable data: Day 18 reminder upcoming, Day 19 reminder today, confirm once, refresh and verify saved state/reminder removed; existing Day 21 hatching and capacity unchanged. Check push settings.

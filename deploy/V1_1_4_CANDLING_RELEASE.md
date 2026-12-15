# v1.1.4 candling correction candidate

Do not merge or deploy until all checks pass. This branch does not modify production.

1. Run frontend lint, all tests and build. Run backend unit and isolated integration tests, including role checks for both OWNER and ADMIN, anonymous rejection, CSRF, capacity and stale-count conflicts, unchanged billing, audit rollback, and Sheets event processing. Never point tests at TiDB production or live Sheets.
2. Restore a fresh production backup to an isolated database and apply database/migrations/MODULE16_V1_1_4_CANDLING.sql there. Verify existing tables and counts unchanged, then exercise correction and audit API using the isolated app.
3. Verify fresh production backup and restore readiness; inspect live schema; apply only the additive migration to production before deploying the backend. Confirm the new table definition.
4. Preserve manual deployment controls. Deploy the verified backend commit first. Verify health, then test staged production frontend. Promote only when checks pass.
5. Verify existing records and read-only screens; use a real authorized correction only if actually needed. Retain prior deployments. Roll back frontend then backend if needed; keep the additive audit table and existing records.

Note: HATCHED batches not physically cleared still occupy slots; corrected veined counts adjust those slots, whereas cleared and delivered batches stay at zero. No payment changes.

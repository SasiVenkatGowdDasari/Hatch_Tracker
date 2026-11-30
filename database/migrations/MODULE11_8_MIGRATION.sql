USE hatch_tracker;
-- Run once before starting the updated backend. Existing approvals remain anonymous.
SET @ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='hatching_records' AND column_name='public_identity_consent')=0,'ALTER TABLE hatching_records ADD COLUMN public_identity_consent BOOLEAN NOT NULL DEFAULT FALSE','SELECT 1');
PREPARE migration FROM @ddl;
EXECUTE migration;
DEALLOCATE PREPARE migration;

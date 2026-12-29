-- Apply once using the schema administrator BEFORE deploying the backend.
-- Nullable: existing batches remain unconfirmed; no data or counts are overwritten.
ALTER TABLE incubation_batches ADD COLUMN eggs_placed_down_date DATE NULL;

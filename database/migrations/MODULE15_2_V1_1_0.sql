-- HatchTrack v1.1.0 candidate migration. Apply ONCE to an isolated test schema first.
-- Verify DATABASE(), SHOW CREATE TABLE and existing CHECKs; DDL is auto-committing.
-- No DROP, DELETE, TRUNCATE or USE. Existing IDs and codes are preserved.
ALTER TABLE customers ADD COLUMN alternative_phone_number VARCHAR(15) NULL;
CREATE INDEX idx_customer_alt_phone ON customers(alternative_phone_number);
ALTER TABLE incubation_batches MODIFY COLUMN batch_code VARCHAR(128) NOT NULL;
ALTER TABLE payments MODIFY COLUMN payment_status ENUM('PAID','PENDING','PARTIAL','WAIVED') NOT NULL;
ALTER TABLE payments ADD COLUMN waived_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00;
ALTER TABLE payment_transactions ADD COLUMN entry_type VARCHAR(16) NOT NULL DEFAULT 'COLLECTION';
CREATE TABLE payment_audit_history (
 audit_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY, payment_id BIGINT NOT NULL,
 batch_id BIGINT NOT NULL, actor_admin_id BIGINT NOT NULL, action_type VARCHAR(32) NOT NULL,
 reason VARCHAR(500) NOT NULL, before_state JSON NOT NULL, after_state JSON NOT NULL,
 occurred_at DATETIME(6) NOT NULL, INDEX idx_payment_audit_batch(batch_id,audit_id)
) ENGINE=InnoDB;
CREATE TABLE batch_date_audit_history (
 audit_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY, batch_id BIGINT NOT NULL,
 actor_admin_id BIGINT NOT NULL, reason VARCHAR(500) NOT NULL,
 old_received_date DATE NOT NULL,new_received_date DATE NOT NULL,old_start_date DATE NULL,new_start_date DATE NULL,
 occurred_at DATETIME(6) NOT NULL,INDEX idx_batch_date_audit_batch(batch_id,audit_id)
) ENGINE=InnoDB;
CREATE TABLE backup_sync_outbox (
 outbox_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,event_id CHAR(36) NOT NULL UNIQUE,
 aggregate_type VARCHAR(24) NOT NULL,aggregate_id BIGINT NOT NULL,event_type VARCHAR(32) NOT NULL,
 payload JSON NOT NULL,status VARCHAR(16) NOT NULL DEFAULT 'PENDING',attempt_count INT NOT NULL DEFAULT 0,
 created_at DATETIME(6) NOT NULL,next_attempt_at DATETIME(6) NOT NULL,lease_token CHAR(36) NULL,
 lease_until DATETIME(6) NULL,synced_at DATETIME(6) NULL,last_error VARCHAR(200) NULL,
 INDEX idx_backup_due(status,next_attempt_at,outbox_id)
) ENGINE=InnoDB;

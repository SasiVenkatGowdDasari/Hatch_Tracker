-- Disposable CI only: same outbox definition as module 15.2 production migration.
CREATE TABLE IF NOT EXISTS backup_sync_outbox (
 outbox_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,event_id CHAR(36) NOT NULL UNIQUE,
 aggregate_type VARCHAR(24) NOT NULL,aggregate_id BIGINT NOT NULL,event_type VARCHAR(32) NOT NULL,
 payload JSON NOT NULL,status VARCHAR(16) NOT NULL DEFAULT 'PENDING',attempt_count INT NOT NULL DEFAULT 0,
 created_at DATETIME(6) NOT NULL,next_attempt_at DATETIME(6) NOT NULL,lease_token CHAR(36) NULL,
 lease_until DATETIME(6) NULL,synced_at DATETIME(6) NULL,last_error VARCHAR(200) NULL,
 INDEX idx_backup_due(status,next_attempt_at,outbox_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payment_audit_history (
 audit_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY, payment_id BIGINT NOT NULL,
 batch_id BIGINT NOT NULL, actor_admin_id BIGINT NOT NULL, action_type VARCHAR(32) NOT NULL,
 reason VARCHAR(500) NOT NULL, before_state JSON NOT NULL, after_state JSON NOT NULL,
 occurred_at DATETIME(6) NOT NULL, INDEX idx_payment_audit_batch(batch_id,audit_id)
) ENGINE=InnoDB;

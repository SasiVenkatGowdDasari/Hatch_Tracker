-- HatchTrack v1.1.4. Test on an isolated restored database before production.
-- Verify SELECT DATABASE() and backup/restore readiness before applying.
-- Additive only; no existing records are altered. Keep table on app rollback.
CREATE TABLE IF NOT EXISTS candling_audit_history (
 audit_id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 batch_id BIGINT NOT NULL,
 actor_admin_id BIGINT NOT NULL,
 old_veined_eggs INT NOT NULL,
 new_veined_eggs INT NOT NULL,
 old_occupied_eggs INT NOT NULL,
 new_occupied_eggs INT NOT NULL,
 reason VARCHAR(500) NOT NULL,
 occurred_at DATETIME(6) NOT NULL,
 INDEX idx_candling_audit_batch(batch_id,audit_id)
) ENGINE=InnoDB;

USE hatch_tracker;
CREATE TABLE IF NOT EXISTS admin_notification_settings (
 admin_id BIGINT NOT NULL PRIMARY KEY,
 enabled BOOLEAN NOT NULL DEFAULT FALSE,
 reminder_time VARCHAR(5) NOT NULL DEFAULT '08:00',
 candling BOOLEAN NOT NULL DEFAULT TRUE,
 hatching BOOLEAN NOT NULL DEFAULT TRUE,
 delivery BOOLEAN NOT NULL DEFAULT TRUE,
 overdue BOOLEAN NOT NULL DEFAULT TRUE,
 effective_at DATETIME(6) NOT NULL,
 CONSTRAINT fk_notification_admin FOREIGN KEY(admin_id) REFERENCES admin_users(admin_id)
) ENGINE=InnoDB;
-- Existing devices may disagree. Preserve their records; require each admin to confirm account preferences once.

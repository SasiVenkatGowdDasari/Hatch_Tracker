-- Run with backend stopped and backup completed. MySQL 8.
USE hatch_tracker;
-- Verify there is exactly one existing account before promotion.
SELECT admin_id, name, role, enabled FROM admin_users;
ALTER TABLE admin_users MODIFY COLUMN role VARCHAR(20) NOT NULL;
CREATE TABLE IF NOT EXISTS incubator_guard (guard_id INT NOT NULL PRIMARY KEY) ENGINE=InnoDB;
INSERT INTO incubator_guard (guard_id) VALUES (1) ON DUPLICATE KEY UPDATE guard_id=1;
-- Promote only when there is exactly one account and it is enabled.
-- Derived table avoids MySQL target-table restriction.
UPDATE admin_users a JOIN (SELECT MIN(admin_id) AS only_id FROM admin_users HAVING COUNT(*)=1) s
ON a.admin_id=s.only_id SET a.role='OWNER', a.security_version=a.security_version+1
WHERE a.role='ADMIN' AND a.enabled=1;
SELECT admin_id, name, role, enabled FROM admin_users;
SELECT * FROM incubator_guard;

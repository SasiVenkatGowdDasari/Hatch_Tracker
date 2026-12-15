-- v1.2.0 additive finance schema. Do not run on production until verified.
CREATE TABLE IF NOT EXISTS finance_opening (
 id INT PRIMARY KEY, start_date DATE NOT NULL, bank_balance DECIMAL(15,2) NOT NULL,
 nagababu_share DECIMAL(15,2) NOT NULL, sasi_share DECIMAL(15,2) NOT NULL,
 actor_admin_id BIGINT NOT NULL, created_at DATETIME(6) NOT NULL
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS finance_entries (
 entry_id BIGINT AUTO_INCREMENT PRIMARY KEY, request_key VARCHAR(80) NOT NULL UNIQUE,
 entry_type VARCHAR(24) NOT NULL, partner VARCHAR(16), amount DECIMAL(15,2) NOT NULL,
 transaction_date DATE NOT NULL, reason VARCHAR(200) NOT NULL, notes VARCHAR(500) NOT NULL,
 actor_admin_id BIGINT NOT NULL, version BIGINT NOT NULL DEFAULT 0,
 created_at DATETIME(6) NOT NULL, INDEX idx_finance_date(transaction_date,entry_id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS finance_audit_history (
 audit_id BIGINT AUTO_INCREMENT PRIMARY KEY, entry_id BIGINT NOT NULL,
 actor_admin_id BIGINT NOT NULL, reason VARCHAR(500) NOT NULL,
 before_state TEXT NOT NULL, after_state TEXT NOT NULL, occurred_at DATETIME(6) NOT NULL,
 INDEX idx_finance_audit(entry_id,audit_id)
) ENGINE=InnoDB;

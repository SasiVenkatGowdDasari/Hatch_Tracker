-- Additive, rerunnable. Pending requests never enter the cash ledger.
CREATE TABLE IF NOT EXISTS finance_expense_requests (
 request_id BIGINT AUTO_INCREMENT PRIMARY KEY,
 request_key VARCHAR(80) NOT NULL UNIQUE,
 amount DECIMAL(15,2) NOT NULL,
 transaction_date DATE NOT NULL,
 reason VARCHAR(200) NOT NULL,
 notes VARCHAR(500) NOT NULL,
 submitted_by BIGINT NOT NULL,
 submitted_name VARCHAR(100) NOT NULL,
 submitted_at DATETIME(6) NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
 reviewed_by BIGINT NULL,
 reviewed_at DATETIME(6) NULL,
 review_note VARCHAR(500) NOT NULL DEFAULT '',
 approved_entry_id BIGINT NULL UNIQUE,
 INDEX idx_finance_expense_requests_status(status,request_id),
 INDEX idx_finance_expense_requests_submitter(submitted_by,request_id)
) ENGINE=InnoDB;

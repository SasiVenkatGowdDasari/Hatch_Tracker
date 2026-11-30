-- Run only if columns do not already exist (production validate mode).
ALTER TABLE customers ADD COLUMN first_name VARCHAR(100) NULL, ADD COLUMN last_name VARCHAR(100) NULL;

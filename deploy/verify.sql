-- Read-only source/destination comparison. Run with the intended database selected.
SELECT COUNT(*) AS customers FROM customers;
SELECT COUNT(*) AS batches, COALESCE(SUM(total_eggs),0) AS received_eggs, COALESCE(SUM(occupied_eggs),0) AS occupied_eggs FROM incubation_batches;
SELECT COUNT(*) AS payments, COALESCE(SUM(total_amount),0) AS billed FROM payments;
SELECT COUNT(*) AS receipts, COALESCE(SUM(amount),0) AS recorded_receipts FROM payment_transactions;
SELECT COUNT(*) AS candling_records FROM candling_records;
SELECT COUNT(*) AS hatching_records FROM hatching_records;
SELECT COUNT(*) AS delivery_records FROM delivery_records;
SELECT COUNT(*) AS feedback_videos FROM feedback_videos;
SELECT COUNT(*) AS admins FROM admin_users;
SELECT COUNT(*) AS account_settings FROM admin_notification_settings;
SELECT COUNT(*) AS notification_history FROM notification_history;
SELECT guard_id FROM incubator_guard WHERE guard_id=1;

Module 11.7.B delivery validation patch
Apply after 11.7.B. Stop, back up project and database, extract into project root, start. No SQL migration.
Delivery defaults to today and minimum includes full payment date; existing historical dates are accepted only if valid. No payment dates are rewritten. Business API returns validation reasons. Delivery uses IST.
Test OWNER and ADMIN on separate eligible batches, historical date before payment rejected, count above hatched rejected, unpaid rejected, full payment today plus delivery today succeeds, legacy missing surname shows reason.
Static review of reconstructed source only; no full build, MySQL or browser test performed. Actual failing request and database row not supplied.

UPDATE "RemediationTask" SET status = 'open' WHERE status = 'in_progress';
UPDATE "RemediationTask" SET status = 'closed' WHERE status = 'blocked';

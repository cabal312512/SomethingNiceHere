CREATE TABLE "seed_batches" (
	"key" text PRIMARY KEY NOT NULL,
	"created_at" bigint NOT NULL
);
--> statement-breakpoint
-- Recover receipts cleared by the previous database delete action, only when
-- that deletion is still the current version. Later edits are never overwritten.
UPDATE borrows b SET receipt = a.before->>'receipt', version = b.version + 1
FROM admin_audit a
WHERE a.action = 'database.delete' AND a.target = 'public.borrows'
  AND a.target_id = b.id::text AND b.status = 'deleted' AND b.receipt = ''
  AND coalesce(a.before->>'receipt', '') <> ''
  AND (a.before->>'version')::integer + 1 = b.version;

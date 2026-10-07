CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"username" text NOT NULL,
	"email" text,
	"password_hash" text NOT NULL,
	"recovery_hash" text NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	"password_changed_at" bigint NOT NULL,
	"recovery_updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" uuid NOT NULL,
	"token_hash" text PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"credential_version" integer NOT NULL,
	"device" text NOT NULL,
	"created_at" bigint NOT NULL,
	"last_seen_at" bigint NOT NULL,
	"expires_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "receipts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"borrow_id" uuid NOT NULL,
	"body" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"review_flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" bigint NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"origin_snapshot" jsonb,
	"provenance" jsonb DEFAULT '{"origin":"user","adminEdited":false,"editedAt":null}'::jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "reason_details" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "merged_into_id" uuid;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_sessions_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_borrow_id_borrows_id_fk" FOREIGN KEY ("borrow_id") REFERENCES "public"."borrows"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "account_username_unique" ON "accounts" USING btree ("username");--> statement-breakpoint
CREATE UNIQUE INDEX "account_user_unique" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "auth_session_id_unique" ON "auth_sessions" USING btree ("id");--> statement-breakpoint
CREATE INDEX "auth_account_idx" ON "auth_sessions" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "auth_expiry_idx" ON "auth_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "receipt_borrow_idx" ON "receipts" USING btree ("borrow_id");--> statement-breakpoint
CREATE INDEX "receipt_review_idx" ON "receipts" USING btree ("status","created_at");
--> statement-breakpoint
INSERT INTO receipts (id,borrow_id,body,status,review_flags,created_at,version,provenance)
SELECT id,id,receipt,status,review_flags,created_at,version,provenance FROM borrows WHERE receipt<>'' OR status='deleted' ON CONFLICT DO NOTHING;
--> statement-breakpoint
UPDATE borrows SET receipt='',review_flags='[]'::jsonb;

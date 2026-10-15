CREATE TABLE "daily_habitats" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"day" text NOT NULL,
	"state" jsonb NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "daily_habitats" ADD CONSTRAINT "daily_habitats_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "habitat_account_day_unique" ON "daily_habitats" USING btree ("account_id","day");--> statement-breakpoint
CREATE INDEX "habitat_day_idx" ON "daily_habitats" USING btree ("day");
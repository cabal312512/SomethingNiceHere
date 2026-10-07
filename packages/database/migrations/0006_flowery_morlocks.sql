CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY NOT NULL,
	"scope" text NOT NULL,
	"value" text NOT NULL,
	"label" text NOT NULL,
	"normalized" text NOT NULL,
	"locale" text NOT NULL,
	"translations" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"aliases" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"target" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"review_flags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"provenance" jsonb NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "tag_scope_value_unique" ON "tags" USING btree ("scope","value");--> statement-breakpoint
CREATE UNIQUE INDEX "tag_scope_name_unique" ON "tags" USING btree ("scope","normalized");--> statement-breakpoint
CREATE INDEX "tag_status_scope_idx" ON "tags" USING btree ("status","scope");
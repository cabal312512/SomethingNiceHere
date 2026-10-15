CREATE TABLE "canvas_objects" (
	"id" uuid PRIMARY KEY NOT NULL,
	"owner_id" uuid,
	"x" integer NOT NULL,
	"y" integer NOT NULL,
	"body" jsonb NOT NULL,
	"version" integer NOT NULL,
	"revision" integer NOT NULL,
	"deleted" boolean DEFAULT false NOT NULL,
	"created_at" bigint NOT NULL,
	"updated_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "canvas_snapshots" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" bigint NOT NULL,
	"objects" jsonb NOT NULL,
	"settings" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shared_canvas" (
	"id" integer PRIMARY KEY NOT NULL,
	"epoch" uuid NOT NULL,
	"revision" integer NOT NULL,
	"settings" jsonb NOT NULL
);
--> statement-breakpoint
CREATE INDEX "canvas_revision_idx" ON "canvas_objects" USING btree ("revision");--> statement-breakpoint
CREATE INDEX "canvas_owner_idx" ON "canvas_objects" USING btree ("owner_id","deleted");
ALTER TABLE "borrows" ADD COLUMN "provenance" jsonb DEFAULT '{"origin":"user","adminEdited":false,"editedAt":null}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "content" ADD COLUMN "provenance" jsonb DEFAULT '{"origin":"user","adminEdited":false,"editedAt":null}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "provenance" jsonb DEFAULT '{"origin":"user","adminEdited":false,"editedAt":null}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "provenance" jsonb DEFAULT '{"origin":"user","adminEdited":false,"editedAt":null}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "site_controls" ADD COLUMN "provenance" jsonb DEFAULT '{"origin":"system","adminEdited":false,"editedAt":null}'::jsonb NOT NULL;
--> statement-breakpoint
-- One-time import of historical provenance. Future reads and writes use only the row.
UPDATE content c SET provenance = jsonb_build_object(
  'origin', CASE WHEN coalesce((c.payload->>'seed')::boolean,false) THEN 'seed'
    WHEN EXISTS (SELECT 1 FROM admin_audit a WHERE a.target='public.content' AND a.target_id=c.id::text AND a.action='database.insert') THEN 'admin'
    WHEN c.owner_id IS NOT NULL THEN 'user' ELSE 'unknown' END,
  'adminEdited', EXISTS (SELECT 1 FROM admin_audit a WHERE a.target='public.content' AND a.target_id=c.id::text AND a.action='database.update'),
  'editedAt', (SELECT max(a.created_at) FROM admin_audit a WHERE a.target='public.content' AND a.target_id=c.id::text AND a.action='database.update'));
--> statement-breakpoint
UPDATE borrows b SET provenance = jsonb_build_object('origin','user',
  'adminEdited', EXISTS (SELECT 1 FROM admin_audit a WHERE a.target='public.borrows' AND a.target_id=b.id::text AND a.action='database.update'),
  'editedAt', (SELECT max(a.created_at) FROM admin_audit a WHERE a.target='public.borrows' AND a.target_id=b.id::text AND a.action='database.update'));
--> statement-breakpoint
UPDATE sessions s SET provenance = jsonb_build_object('origin','user',
  'adminEdited', EXISTS (SELECT 1 FROM admin_audit a WHERE a.target='public.sessions' AND a.target_id=s.id::text AND a.action='database.update'),
  'editedAt', (SELECT max(a.created_at) FROM admin_audit a WHERE a.target='public.sessions' AND a.target_id=s.id::text AND a.action='database.update'));
--> statement-breakpoint
UPDATE reports r SET provenance = jsonb_build_object('origin','user',
  'adminEdited', EXISTS (SELECT 1 FROM admin_audit a WHERE a.target='public.reports' AND a."after"->>'content_id'=r.content_id::text AND a."after"->>'session_id'=r.session_id::text AND a.action='database.update'),
  'editedAt', (SELECT max(a.created_at) FROM admin_audit a WHERE a.target='public.reports' AND a."after"->>'content_id'=r.content_id::text AND a."after"->>'session_id'=r.session_id::text AND a.action='database.update'));
--> statement-breakpoint
UPDATE site_controls s SET provenance = jsonb_build_object('origin','system',
  'adminEdited', EXISTS (SELECT 1 FROM admin_audit a WHERE a.target_id=s.id::text AND ((a.target='public.site_controls' AND a.action='database.update') OR (a.target='site' AND a.action='controls.update'))),
  'editedAt', (SELECT max(a.created_at) FROM admin_audit a WHERE a.target_id=s.id::text AND ((a.target='public.site_controls' AND a.action='database.update') OR (a.target='site' AND a.action='controls.update'))));

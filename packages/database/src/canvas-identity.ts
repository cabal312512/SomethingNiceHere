import type { Store } from './memory';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, sql } from 'drizzle-orm';
import { canvasObjects, sharedCanvas } from './schema';
import { canvasWidth, canvasHeight } from '@snh/contracts/canvas';

export function memoryCanvasIdentity(
  state: Store,
  from: string,
  target?: string,
  preserve = false,
) {
  const affected = state.canvasObjects?.filter((o) => o.ownerId === from) ?? [];
  const inSnapshots = state.canvasSnapshots?.some((s) =>
    s.objects.some((o) => o.ownerId === from),
  );
  const revision =
    (affected.length || inSnapshots) && state.canvasBoard
      ? ++state.canvasBoard.revision
      : (state.canvasBoard?.revision ?? 0);
  for (const o of affected) {
    o.ownerId = target ?? null;
    o.revision = revision;
    o.version++;
    o.updatedAt = Date.now();
    if (!target && !preserve) {
      o.deleted = true;
      o.x = Math.min(o.x, canvasWidth - 80);
      o.y = Math.min(o.y, canvasHeight - 80);
      o.body = {
        kind: 'stamp',
        stamp: 'star',
        color: '#367d9a',
        size: 64,
        rotation: 0,
      };
    }
  }
  for (const snapshot of state.canvasSnapshots ?? [])
    snapshot.objects =
      target || preserve
        ? snapshot.objects.map((o) =>
            o.ownerId === from ? { ...o, ownerId: target ?? null } : o,
          )
        : snapshot.objects.filter((o) => o.ownerId !== from);
}
type Db = Pick<PostgresJsDatabase, 'select' | 'update' | 'execute'>;
export async function postgresCanvasIdentity(
  tx: Db,
  from: string,
  target?: string,
  preserve = false,
) {
  const [board] = await tx
    .select()
    .from(sharedCanvas)
    .where(eq(sharedCanvas.id, 1))
    .for('update');
  if (!board) return;
  const changed = await tx
    .update(canvasObjects)
    .set({
      ownerId: target ?? null,
      revision: board.revision + 1,
      version: sql`${canvasObjects.version} + 1`,
      updatedAt: Date.now(),
      ...(!target && !preserve
        ? {
            deleted: true,
            x: sql`least(${canvasObjects.x}, ${canvasWidth - 80})`,
            y: sql`least(${canvasObjects.y}, ${canvasHeight - 80})`,
            body: {
              kind: 'stamp' as const,
              stamp: 'star' as const,
              color: '#367d9a' as const,
              size: 64,
              rotation: 0,
            },
          }
        : {}),
    })
    .where(eq(canvasObjects.ownerId, from))
    .returning({ id: canvasObjects.id });
  if (changed.length)
    await tx
      .update(sharedCanvas)
      .set({ revision: board.revision + 1 })
      .where(eq(sharedCanvas.id, 1));
  if (target || preserve)
    await tx.execute(
      sql`update canvas_snapshots set objects=(select coalesce(jsonb_agg(case when item->>'ownerId'=${from} then jsonb_set(item,'{ownerId}',coalesce(to_jsonb(${target ?? null}::text),'null'::jsonb)) else item end),'[]'::jsonb) from jsonb_array_elements(objects) item)`,
    );
  else
    await tx.execute(
      sql`update canvas_snapshots set objects=(select coalesce(jsonb_agg(item),'[]'::jsonb) from jsonb_array_elements(objects) item where item->>'ownerId' is distinct from ${from})`,
    );
}

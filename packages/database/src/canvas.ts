import type { CanvasRepository, CanvasTransaction } from '@snh/domain/canvas';
import { DomainError } from '@snh/domain';
import { emptyCanvasBoard, type CanvasBoard } from '@snh/contracts/canvas';
import type { Store } from './memory';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { eq, gt, asc, desc, sql, inArray } from 'drizzle-orm';
import { sharedCanvas, canvasObjects, canvasSnapshots } from './schema';

export function memoryCanvas(
  get: () => Store,
  persist: () => Promise<void>,
): CanvasRepository {
  let queue: Promise<unknown> = Promise.resolve();
  const atomic: CanvasRepository['atomic'] = (change) => {
    const operation = queue
      .catch(() => {})
      .then(async () => {
        const state = get(),
          before = structuredClone({
            board: state.canvasBoard,
            objects: state.canvasObjects,
            snapshots: state.canvasSnapshots,
          });
        const board = structuredClone(state.canvasBoard ?? emptyCanvasBoard()),
          objects = structuredClone(state.canvasObjects ?? []),
          snapshots = structuredClone(state.canvasSnapshots ?? []);
        const authorizations: [string, string, boolean][] = [];
        const authorized = (id: string, hash: string, account: boolean) =>
          account
            ? !!get().authSessions?.some(
                (login) =>
                  login.tokenHash === hash &&
                  login.expiresAt > Date.now() &&
                  get().accounts?.some(
                    (a) =>
                      a.id === login.accountId &&
                      a.userId === id &&
                      a.version === login.credentialVersion,
                  ),
              )
            : !!get().sessions.some(
                (s) =>
                  s.id === id &&
                  s.tokenHash === hash &&
                  !s.mergedIntoId &&
                  s.expiresAt > Date.now(),
              );
        const tx: CanvasTransaction = {
          authorizes: async (id, hash, account) => {
            authorizations.push([id, hash, account]);
            return authorized(id, hash, account);
          },
          board,
          get: async (id) => objects.find((o) => o.id === id),
          put: async (row) => {
            const i = objects.findIndex((o) => o.id === row.id);
            if (i < 0) objects.push(structuredClone(row));
            else objects[i] = structuredClone(row);
          },
          objects: async () => objects.filter((o) => !o.deleted),
          counts: async (owner) => {
            const active = objects.filter((o) => !o.deleted);
            return {
              total: active.length,
              archived: objects.length - active.length,
              own: active.filter((o) => o.ownerId === owner).length,
              notes: active.filter(
                (o) => o.ownerId === owner && o.body.kind === 'note',
              ).length,
            };
          },
          compact: async () => {
            for (let i = objects.length - 1; i >= 0; i--)
              if (objects[i]!.deleted) objects.splice(i, 1);
          },
          clear: async () => {
            objects.length = 0;
          },
          snapshots: async () => snapshots,
          saveSnapshot: async (snapshot) => {
            snapshots.push(snapshot);
            snapshots.sort((a, b) => b.createdAt - a.createdAt);
            snapshots.length = Math.min(snapshots.length, 8);
          },
        };
        const result = await change(tx);
        // Account erasure/merging must win over an in-flight local canvas write.
        if (authorizations.some((args) => !authorized(...args)))
          throw new DomainError('SESSION_EXPIRED', 403);
        if (
          get() !== state ||
          state.canvasBoard?.revision !== before.board?.revision ||
          state.canvasBoard?.epoch !== before.board?.epoch
        )
          throw new DomainError('CANVAS_CHANGED', 409);
        state.canvasBoard = board;
        state.canvasObjects = objects;
        state.canvasSnapshots = snapshots;
        try {
          await persist();
        } catch (error) {
          state.canvasBoard = before.board;
          state.canvasObjects = before.objects;
          state.canvasSnapshots = before.snapshots;
          throw error;
        }
        return structuredClone(result);
      });
    queue = operation;
    return operation;
  };
  return {
    atomic,
    snapshots: async () =>
      (get().canvasSnapshots ?? []).map(({ id, name, createdAt, objects }) => ({
        id,
        name,
        createdAt,
        count: objects.length,
      })),
    snapshot: async (id) =>
      structuredClone(get().canvasSnapshots?.find((s) => s.id === id)),
    async read(after, epoch) {
      if (!get().canvasBoard) await atomic(async () => {});
      await queue.catch(() => {});
      const board = get().canvasBoard!,
        reset =
          epoch !== board.epoch ||
          after === undefined ||
          after > board.revision;
      return structuredClone({
        board,
        reset,
        objects: (get().canvasObjects ?? []).filter((o) =>
          reset ? !o.deleted : o.revision > after!,
        ),
      });
    },
  };
}
export function postgresCanvas(db: PostgresJsDatabase): CanvasRepository {
  return {
    snapshots: async () =>
      db
        .select({
          id: canvasSnapshots.id,
          name: canvasSnapshots.name,
          createdAt: canvasSnapshots.createdAt,
          count: sql<number>`jsonb_array_length(objects)`,
        })
        .from(canvasSnapshots)
        .orderBy(desc(canvasSnapshots.createdAt)),
    snapshot: async (id) =>
      (
        await db
          .select()
          .from(canvasSnapshots)
          .where(eq(canvasSnapshots.id, id))
      )[0],
    async read(after, epoch) {
      return db.transaction(async (tx) => {
        await tx
          .insert(sharedCanvas)
          .values(emptyCanvasBoard())
          .onConflictDoNothing();
        const [board] = await tx
          .select()
          .from(sharedCanvas)
          .where(eq(sharedCanvas.id, 1))
          .for('share');
        const reset =
          epoch !== board!.epoch ||
          after === undefined ||
          after > board!.revision;
        const objects = await tx
          .select()
          .from(canvasObjects)
          .where(
            reset
              ? eq(canvasObjects.deleted, false)
              : gt(canvasObjects.revision, after!),
          )
          .orderBy(asc(canvasObjects.revision), asc(canvasObjects.id));
        return { board: board as CanvasBoard, reset, objects };
      });
    },
    atomic(change) {
      return db.transaction(async (dbtx) => {
        await dbtx
          .insert(sharedCanvas)
          .values(emptyCanvasBoard())
          .onConflictDoNothing();
        const [row] = await dbtx
          .select()
          .from(sharedCanvas)
          .where(eq(sharedCanvas.id, 1))
          .for('update');
        const tx: CanvasTransaction = {
          authorizes: async (id, hash, account) => {
            const result = account
              ? await dbtx.execute(
                  sql`select 1 from auth_sessions a join accounts b on b.id=a.account_id join sessions u on u.id=b.user_id where a.token_hash=${hash} and b.user_id=${id} and a.credential_version=b.version and a.expires_at>${Date.now()} and u.merged_into_id is null limit 1`,
                )
              : await dbtx.execute(
                  sql`select 1 from sessions where id=${id} and token_hash=${hash} and expires_at>${Date.now()} and merged_into_id is null limit 1`,
                );
            return result.length > 0;
          },
          board: row as CanvasBoard,
          get: async (id) =>
            (
              await dbtx
                .select()
                .from(canvasObjects)
                .where(eq(canvasObjects.id, id))
            )[0],
          put: async (object) => {
            await dbtx
              .insert(canvasObjects)
              .values(object)
              .onConflictDoUpdate({ target: canvasObjects.id, set: object });
          },
          objects: async () =>
            dbtx
              .select()
              .from(canvasObjects)
              .where(eq(canvasObjects.deleted, false))
              .orderBy(asc(canvasObjects.revision), asc(canvasObjects.id)),
          counts: async (owner) => {
            const [counts] = await dbtx
              .select({
                total: sql<number>`count(*) filter(where not deleted)::int`,
                archived: sql<number>`count(*) filter(where deleted)::int`,
                own: sql<number>`count(*) filter(where not deleted and owner_id=${owner})::int`,
                notes: sql<number>`count(*) filter(where not deleted and owner_id=${owner} and body->>'kind'='note')::int`,
              })
              .from(canvasObjects);
            return counts!;
          },
          compact: async () => {
            await dbtx
              .delete(canvasObjects)
              .where(eq(canvasObjects.deleted, true));
          },
          clear: async () => {
            await dbtx.delete(canvasObjects);
          },
          snapshots: async () =>
            dbtx
              .select()
              .from(canvasSnapshots)
              .orderBy(desc(canvasSnapshots.createdAt)),
          saveSnapshot: async (snapshot) => {
            await dbtx.insert(canvasSnapshots).values(snapshot);
            const old = await dbtx
              .select({ id: canvasSnapshots.id })
              .from(canvasSnapshots)
              .orderBy(desc(canvasSnapshots.createdAt))
              .offset(8);
            if (old.length)
              await dbtx.delete(canvasSnapshots).where(
                inArray(
                  canvasSnapshots.id,
                  old.map((o) => o.id),
                ),
              );
          },
        };
        const result = await change(tx);
        await dbtx
          .update(sharedCanvas)
          .set(tx.board)
          .where(eq(sharedCanvas.id, 1));
        return result;
      });
    },
  };
}

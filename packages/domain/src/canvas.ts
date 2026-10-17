import { DomainError } from './errors';
import { assessText } from './moderation';
import {
  canvasObjectSchema,
  canvasObjectLimit,
  type CanvasBoard,
  type CanvasObject,
  type CanvasDelta,
  type CanvasCommand,
  type CanvasSnapshot,
  type CanvasAdminAction,
} from '@snh/contracts/canvas';

export interface CanvasTransaction {
  authorizes(id: string, hash: string, account: boolean): Promise<boolean>;
  board: CanvasBoard;
  get(id: string): Promise<CanvasObject | undefined>;
  put(object: CanvasObject): Promise<void>;
  objects(): Promise<CanvasObject[]>;
  counts(
    ownerId: string,
  ): Promise<{ total: number; own: number; notes: number; archived: number }>;
  compact(): Promise<void>;
  clear(): Promise<void>;
  snapshots(): Promise<CanvasSnapshot[]>;
  saveSnapshot(snapshot: CanvasSnapshot): Promise<void>;
}
export interface CanvasRepository {
  read(after?: number, epoch?: string): Promise<CanvasDelta>;
  snapshots(): Promise<
    { id: string; name: string; createdAt: number; count: number }[]
  >;
  snapshot(id: string): Promise<CanvasSnapshot | undefined>;
  atomic<T>(change: (transaction: CanvasTransaction) => Promise<T>): Promise<T>;
}
export async function applyCanvasCommand(
  tx: CanvasTransaction,
  ownerId: string,
  command: CanvasCommand,
  admin = false,
  now = Date.now(),
) {
  if (command.epoch !== tx.board.epoch)
    throw new DomainError('CANVAS_CHANGED', 409);
  if (!admin && (!tx.board.settings.enabled || tx.board.settings.frozen))
    throw new DomainError('CANVAS_FROZEN', 403);
  const old = await tx.get(command.id);
  if (old && !admin && old.ownerId !== ownerId)
    throw new DomainError('CANVAS_NOT_YOURS', 403);
  if (command.action === 'remove') {
    if (!old) throw new DomainError('NOT_FOUND', 404);
    if (old.deleted) return old;
    if (old.version !== command.version)
      throw new DomainError('VERSION_CONFLICT', 409);
    const row = {
      ...old,
      deleted: true,
      version: old.version + 1,
      revision: ++tx.board.revision,
      updatedAt: now,
    };
    await tx.put(row);
    return row;
  }
  if (
    command.body.kind === 'note' &&
    assessText(command.body.text).status !== 'published'
  )
    throw new DomainError('CANVAS_TEXT_REJECTED', 400);
  if (command.action === 'add') {
    if (old) {
      if (
        !old.deleted &&
        old.x === command.x &&
        old.y === command.y &&
        JSON.stringify(old.body) === JSON.stringify(command.body)
      )
        return old;
      throw new DomainError('VERSION_CONFLICT', 409);
    }
    const counts = await tx.counts(ownerId);
    if (
      counts.total >= canvasObjectLimit ||
      (!admin &&
        (counts.own >= tx.board.settings.maxPerPerson ||
          (command.body.kind === 'note' &&
            counts.notes >= tx.board.settings.maxNotesPerPerson)))
    )
      throw new DomainError('CANVAS_FULL', 409);
    if (counts.archived >= 6000) {
      await tx.compact();
      tx.board.epoch = crypto.randomUUID();
    }
  } else {
    if (!old || old.deleted) throw new DomainError('NOT_FOUND', 404);
    const editableNote =
        old.body.kind === 'note' && command.body.kind === 'note',
      movableStamp =
        old.body.kind === 'stamp' &&
        command.body.kind === 'stamp' &&
        JSON.stringify(old.body) === JSON.stringify(command.body);
    if (!admin && !editableNote && !movableStamp)
      throw new DomainError('FORBIDDEN', 403);
    if (
      old.x === command.x &&
      old.y === command.y &&
      JSON.stringify(old.body) === JSON.stringify(command.body)
    )
      return old;
    if (old.version !== command.version)
      throw new DomainError('VERSION_CONFLICT', 409);
  }
  const candidate = {
    id: command.id,
    ownerId: old?.ownerId ?? ownerId,
    x: command.x,
    y: command.y,
    body: command.body,
    version: (old?.version ?? -1) + 1,
    revision: tx.board.revision + 1,
    deleted: false,
    createdAt: old?.createdAt ?? now,
    updatedAt: now,
  };
  const parsed = canvasObjectSchema.safeParse(candidate);
  if (!parsed.success) throw new DomainError('INVALID_INPUT', 400);
  tx.board.revision++;
  await tx.put(parsed.data);
  return parsed.data;
}
export async function administerCanvas(
  tx: CanvasTransaction,
  input: CanvasAdminAction,
) {
  if ('revision' in input && input.revision !== tx.board.revision)
    throw new DomainError('VERSION_CONFLICT', 409);
  if (input.action === 'object')
    return applyCanvasCommand(
      tx,
      '00000000-0000-4000-8000-000000000001',
      input.command,
      true,
    );
  if (input.action === 'settings') {
    tx.board.settings = input.settings;
    tx.board.revision++;
  } else if (input.action === 'snapshot') {
    const snapshot: CanvasSnapshot = {
      id: crypto.randomUUID(),
      name: input.name,
      createdAt: Date.now(),
      objects: await tx.objects(),
      settings: structuredClone(tx.board.settings),
    };
    await tx.saveSnapshot(snapshot);
    return { id: snapshot.id };
  } else {
    const selected =
      input.action === 'restore'
        ? (await tx.snapshots()).find((s) => s.id === input.id)
        : null;
    if (input.action === 'restore' && !selected)
      throw new DomainError('NOT_FOUND', 404);
    await tx.saveSnapshot({
      id: crypto.randomUUID(),
      name: input.action === 'clear' ? '清空前自动保存' : '恢复前自动保存',
      createdAt: Date.now(),
      objects: await tx.objects(),
      settings: structuredClone(tx.board.settings),
    });
    await tx.clear();
    tx.board.epoch = crypto.randomUUID();
    tx.board.revision++;
    if (selected) {
      for (const o of [...selected.objects].sort(
        (a, b) => a.revision - b.revision || a.id.localeCompare(b.id),
      ))
        await tx.put({
          ...o,
          revision: ++tx.board.revision,
          version: o.version + 1,
        });
      // Restoring artwork must not silently reopen a deliberately closed canvas.
    }
  }
  return tx.board;
}

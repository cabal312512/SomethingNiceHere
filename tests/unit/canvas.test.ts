import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serve } from '@hono/node-server';
import { WebSocket } from 'ws';
import type { Server } from 'node:http';
import { MemoryRepository } from '../../packages/database/src/memory';
import { createPostgresRepository } from '../../packages/database/src/postgres';
import {
  applyCanvasCommand,
  administerCanvas,
} from '../../packages/domain/src/canvas';
import {
  canvasCommandSchema,
  type CanvasCommand,
  type CanvasBoard,
} from '../../packages/contracts/src/canvas';
import { CanvasSocketHub } from '../../apps/api/src/canvas-socket';
import { createApp } from '../../apps/api/src/app';
import { parseEnv } from '../../packages/config/src/env';
import { hash } from '../../apps/api/src/security';
import { databaseQuerySchema } from '../../packages/contracts/src/admin';

const owner = crypto.randomUUID(),
  other = crypto.randomUUID();
const note = (
  epoch: string,
  text = '楼下那只猫又在花盆里睡着了。',
): Extract<CanvasCommand, { action: 'add' }> => ({
  action: 'add',
  requestId: crypto.randomUUID(),
  epoch,
  id: crypto.randomUUID(),
  x: 5800,
  y: 3900,
  body: {
    kind: 'note',
    style: 'tape',
    color: '#75aa87',
    text,
    width: 224,
    height: 172,
    rotation: -2,
  },
});
describe('shared canvas transactions', () => {
  it('moves owned stamps with version checks without allowing foreign moves or changes to their artwork', async () => {
    const repo = new MemoryRepository(),
      { board } = await repo.canvas.read(),
      input: Extract<CanvasCommand, { action: 'add' }> = {
        ...note(board.epoch),
        body: {
          kind: 'stamp',
          stamp: 'house',
          color: '#397fc5',
          size: 96,
          rotation: 8,
        },
      };
    await repo.canvas.atomic((tx) => applyCanvasCommand(tx, owner, input));
    const move: Extract<CanvasCommand, { action: 'edit' }> = {
      ...input,
      action: 'edit',
      version: 0,
      x: input.x + 200,
      y: input.y - 100,
    };
    await expect(
      repo.canvas.atomic((tx) => applyCanvasCommand(tx, other, move)),
    ).rejects.toMatchObject({ code: 'CANVAS_NOT_YOURS' });
    const saved = await repo.canvas.atomic((tx) =>
      applyCanvasCommand(tx, owner, move),
    );
    expect(saved).toMatchObject({
      x: move.x,
      y: move.y,
      body: input.body,
      version: 1,
      ownerId: owner,
    });
    await expect(
      repo.canvas.atomic((tx) =>
        applyCanvasCommand(tx, owner, { ...move, x: move.x + 1 }),
      ),
    ).rejects.toMatchObject({ code: 'VERSION_CONFLICT' });
    for (const body of [
      {
        ...input.body,
        kind: 'stamp' as const,
        stamp: 'tree' as const,
        color: '#397fc5' as const,
        size: 96,
        rotation: 8,
      },
      note(board.epoch).body,
      {
        kind: 'stroke' as const,
        brush: 'ink' as const,
        color: '#397fc5' as const,
        size: 7,
        points: [
          [0, 0],
          [20, 20],
        ] as [number, number][],
      },
    ]) {
      await expect(
        repo.canvas.atomic((tx) =>
          applyCanvasCommand(tx, owner, { ...move, version: 1, body }),
        ),
      ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    }
    const snapshot = await repo.canvas.atomic((tx) =>
      administerCanvas(tx, { action: 'snapshot', name: '摆件移动后' }),
    );
    expect(
      (await repo.canvas.snapshot(String(snapshot.id)))?.objects[0],
    ).toMatchObject({ x: move.x, y: move.y, body: input.body });
    const stroke = {
      ...input,
      id: crypto.randomUUID(),
      body: {
        kind: 'stroke' as const,
        brush: 'ink' as const,
        color: '#397fc5' as const,
        size: 7,
        points: [
          [0, 0],
          [20, 20],
        ] as [number, number][],
      },
    };
    await repo.canvas.atomic((tx) => applyCanvasCommand(tx, owner, stroke));
    await expect(
      repo.canvas.atomic((tx) =>
        applyCanvasCommand(tx, owner, {
          ...stroke,
          action: 'edit',
          version: 0,
          x: stroke.x + 20,
        }),
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      repo.canvas.atomic((tx) =>
        applyCanvasCommand(
          tx,
          other,
          { ...move, version: 1, x: move.x + 20 },
          true,
        ),
      ),
    ).resolves.toMatchObject({ x: move.x + 20, version: 2 });
  });
  it('restores overlapping artwork in the same stacking order', async () => {
    const repo = new MemoryRepository(),
      { board } = await repo.canvas.read(),
      a = note(board.epoch),
      b = note(board.epoch, '晚上想煮个面。');
    await repo.canvas.atomic((tx) => applyCanvasCommand(tx, owner, a));
    await repo.canvas.atomic((tx) => applyCanvasCommand(tx, owner, b));
    await repo.canvas.atomic((tx) =>
      applyCanvasCommand(tx, owner, {
        ...a,
        action: 'edit',
        version: 0,
        x: 5900,
      }),
    );
    const order = (await repo.canvas.read()).objects
        .sort((a, b) => a.revision - b.revision)
        .map((o) => o.id),
      saved = await repo.canvas.atomic((tx) =>
        administerCanvas(tx, { action: 'snapshot', name: '叠放顺序' }),
      );
    await repo.canvas.atomic((tx) =>
      administerCanvas(tx, {
        action: 'restore',
        id: String(saved.id),
        revision: tx.board.revision,
      }),
    );
    expect(
      (await repo.canvas.read()).objects
        .sort((a, b) => a.revision - b.revision)
        .map((o) => o.id),
    ).toEqual(order);
  });
  it('preserves concurrent marks, restricts editing and erasing to the author, and rejects unapproved text before publication', async () => {
    const repo = new MemoryRepository(),
      { board } = await repo.canvas.read(),
      input = note(board.epoch);
    const rows = await Promise.all([
      repo.canvas.atomic((tx) => applyCanvasCommand(tx, owner, input)),
      repo.canvas.atomic((tx) =>
        applyCanvasCommand(tx, other, note(board.epoch, '晚上想煮个面。')),
      ),
    ]);
    expect(new Set(rows.map((o) => o.revision)).size).toBe(2);
    await expect(
      repo.canvas.atomic((tx) =>
        applyCanvasCommand(tx, other, {
          action: 'remove',
          requestId: crypto.randomUUID(),
          epoch: board.epoch,
          id: input.id,
          version: 0,
        }),
      ),
    ).rejects.toMatchObject({ code: 'CANVAS_NOT_YOURS' });
    await expect(
      repo.canvas.atomic((tx) =>
        applyCanvasCommand(
          tx,
          owner,
          note(board.epoch, 'visit https://spam.example.com now'),
        ),
      ),
    ).rejects.toMatchObject({ code: 'CANVAS_TEXT_REJECTED' });
    expect((await repo.canvas.read()).objects).toHaveLength(2);
    const duplicate = await repo.canvas.atomic((tx) =>
      applyCanvasCommand(tx, owner, input),
    );
    expect(duplicate.revision).toBe(rows[0]!.revision);
    const edits = await Promise.allSettled(
      ['改成吃饺子。', '还是吃面吧。'].map((text) =>
        repo.canvas.atomic((tx) =>
          applyCanvasCommand(tx, owner, {
            ...input,
            action: 'edit',
            version: 0,
            body: {
              ...input.body,
              kind: 'note',
              style: 'tape',
              color: '#75aa87',
              text,
              width: 224,
              height: 172,
              rotation: -2,
            },
          }),
        ),
      ),
    );
    expect(edits.filter((v) => v.status === 'fulfilled')).toHaveLength(1);
    const saved = (await repo.canvas.read()).objects.find(
      (o) => o.id === input.id,
    )!;
    await repo.canvas.atomic((tx) =>
      applyCanvasCommand(tx, owner, {
        action: 'remove',
        id: saved.id,
        version: saved.version,
        epoch: board.epoch,
        requestId: crypto.randomUUID(),
      }),
    );
    expect(
      (await repo.canvas.read(saved.revision, board.epoch)).objects.find(
        (o) => o.id === saved.id,
      )?.deleted,
    ).toBe(true);
    expect((await repo.canvas.read()).objects).toHaveLength(1);
  });
  it('bounds geometry, quota and payloads; freezes without removing art; restores complete snapshots with a fresh epoch', async () => {
    const repo = new MemoryRepository(),
      { board } = await repo.canvas.read(),
      input = note(board.epoch);
    expect(
      canvasCommandSchema.safeParse({ ...input, ownerId: other }).success,
    ).toBe(false);
    expect(canvasCommandSchema.safeParse({ ...input, x: 2.4 }).success).toBe(
      false,
    );
    const stroke = {
      ...input,
      body: {
        kind: 'stroke',
        brush: 'marker',
        color: '#75aa87',
        size: 40,
        points: [
          [0, 0],
          [20, 20],
        ],
      },
    };
    expect(canvasCommandSchema.safeParse(stroke).success).toBe(false);
    expect(
      canvasCommandSchema.safeParse({
        ...stroke,
        body: {
          ...stroke.body,
          size: 7,
          points: [
            [0, 0],
            [640, 640],
            [0, 0],
            [640, 640],
          ],
        },
      }).success,
    ).toBe(false);
    await repo.canvas.atomic((tx) => applyCanvasCommand(tx, owner, input));
    const snap = (await repo.canvas.atomic((tx) =>
      administerCanvas(tx, { action: 'snapshot', name: '测试画布' }),
    )) as { id: string };
    let current = (await repo.canvas.read()).board;
    await repo.canvas.atomic((tx) =>
      administerCanvas(tx, {
        action: 'settings',
        revision: current.revision,
        settings: { ...current.settings, frozen: true },
      }),
    );
    await expect(
      repo.canvas.atomic((tx) =>
        applyCanvasCommand(tx, owner, note(board.epoch)),
      ),
    ).rejects.toMatchObject({ code: 'CANVAS_FROZEN' });
    current = (await repo.canvas.read()).board;
    await repo.canvas.atomic((tx) =>
      administerCanvas(tx, { action: 'clear', revision: current.revision }),
    );
    expect((await repo.canvas.read()).objects).toHaveLength(0);
    current = (await repo.canvas.read()).board;
    await repo.canvas.atomic((tx) =>
      administerCanvas(tx, {
        action: 'restore',
        revision: current.revision,
        id: snap.id,
      }),
    );
    const restored = await repo.canvas.read(1, board.epoch);
    expect(restored.reset).toBe(true);
    expect(restored.objects).toHaveLength(1);
    expect(restored.board.settings.frozen).toBe(true);
    const backup = await repo.backup!.snapshot();
    await repo.backup!.validate(backup);
    await repo.backup!.restore(backup);
    expect((await repo.canvas.read()).objects).toEqual(restored.objects);
    expect(
      (await repo.canvas.snapshots()).some((s) => s.name === '测试画布'),
    ).toBe(true);
  });
});

describe('canvas WebSocket transport', () => {
  const repo = new MemoryRepository(),
    origin = 'http://canvas.test';
  const config = parseEnv({
    APP_ENV: 'test',
    APP_ORIGIN: origin,
    SESSION_SECRET: 'canvas-test-session-secret-32-characters',
    DATA_DIR: '.cache/canvas-test-unused',
  });
  const hub = new CanvasSocketHub(repo, config),
    app = createApp({ repo, config, canvasLive: hub });
  let server: Server, port: number;
  const sockets: WebSocket[] = [];
  beforeAll(async () => {
    server = await new Promise<Server>((resolve) => {
      const s = serve(
        { fetch: app.fetch, hostname: '127.0.0.1', port: 0 },
        () => resolve(s as Server),
      );
    });
    port = (server.address() as { port: number }).port;
    hub.attach(server);
  });
  afterAll(async () => {
    sockets.forEach((s) => s.terminate());
    hub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
  async function guest() {
    const response = await app.request('/api/session'),
      view = await response.json(),
      cookie = response.headers.get('set-cookie')!.split(';')[0]!;
    return { cookie, csrf: view.csrf as string, id: view.id as string };
  }
  async function ticket(actor: Awaited<ReturnType<typeof guest>>) {
    const response = await app.request('/api/canvas/ticket', {
      method: 'POST',
      headers: {
        Cookie: actor.cookie,
        Origin: origin,
        'X-CSRF-Token': actor.csrf,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    expect(response.status).toBe(200);
    return (await response.json()).ticket as string;
  }
  function connection(token: string, requestOrigin = origin) {
    const ws = new WebSocket(
      `ws://127.0.0.1:${port}/api/canvas/socket`,
      ['snh-canvas-v1', 'ticket.' + token],
      { headers: { Origin: requestOrigin } },
    );
    sockets.push(ws);
    const messages: Record<string, unknown>[] = [];
    ws.on('message', (data) => messages.push(JSON.parse(data.toString())));
    ws.on('error', () => {});
    const wait = async (predicate: (m: Record<string, unknown>) => boolean) => {
      await expect
        .poll(() => messages.find(predicate), { timeout: 5000 })
        .toBeTruthy();
      return messages.find(predicate)!;
    };
    return { ws, messages, wait };
  }
  async function connect(actor: Awaited<ReturnType<typeof guest>>) {
    const c = connection(await ticket(actor));
    await c.wait((m) => m.type === 'sync-end');
    return c;
  }
  it('synchronizes two independent visitors, rejects foreign erasing and risky notes, and recovers after reconnect', async () => {
    const a = await guest(),
      b = await guest(),
      first = await connect(a),
      second = await connect(b),
      { board } = await repo.canvas.read(),
      input = note(board.epoch);
    first.ws.send(JSON.stringify(input));
    await first.wait(
      (m) => m.type === 'ack' && m.requestId === input.requestId,
    );
    const remote = await second.wait(
        (m) =>
          m.type === 'sync-chunk' &&
          (m.objects as { id: string }[]).some((o) => o.id === input.id),
      ),
      received = (remote.objects as { id: string; mine: boolean }[]).find(
        (o) => o.id === input.id,
      )!;
    expect(received.mine).toBe(false);
    expect(received).not.toHaveProperty('ownerId');
    const bad = {
      action: 'remove',
      epoch: board.epoch,
      requestId: crypto.randomUUID(),
      id: input.id,
      version: 0,
    };
    second.ws.send(JSON.stringify(bad));
    expect(
      await second.wait((m) => m.requestId === bad.requestId),
    ).toMatchObject({ type: 'error', code: 'CANVAS_NOT_YOURS' });
    const risk = note(
      board.epoch,
      'click https://spam.example.com for free money',
    );
    first.ws.send(JSON.stringify(risk));
    expect(
      await first.wait((m) => m.requestId === risk.requestId),
    ).toMatchObject({ code: 'CANVAS_TEXT_REJECTED' });
    const duplicate = { ...input, requestId: crypto.randomUUID() };
    first.ws.send(JSON.stringify(duplicate));
    await first.wait((m) => m.requestId === duplicate.requestId);
    expect(
      (await repo.canvas.read()).objects.filter((o) => o.id === input.id),
    ).toHaveLength(1);
    first.ws.close();
    const reconnected = await connect(a);
    const copy = await reconnected.wait(
      (m) =>
        m.type === 'sync-chunk' &&
        (m.objects as { id: string }[]).some((o) => o.id === input.id),
    );
    expect(
      (copy.objects as { id: string; mine: boolean }[]).find(
        (o) => o.id === input.id,
      )?.mine,
    ).toBe(true);
    second.ws.close();
    reconnected.ws.close();
  });
  it('requires the exact origin and a one-use ticket; rejects malformed, binary and oversized messages', async () => {
    const a = await guest(),
      token = await ticket(a);
    const denied = connection(token, 'http://attacker.test');
    await new Promise((resolve) => denied.ws.once('error', resolve));
    const allowed = connection(token);
    await allowed.wait((m) => m.type === 'sync-end');
    const reused = connection(token);
    await new Promise((resolve) => reused.ws.once('error', resolve));
    const closed = new Promise<number>((resolve) =>
      allowed.ws.once('close', (code) => resolve(code)),
    );
    allowed.ws.send('{broken');
    expect(await closed).toBe(1008);
    const binary = await connect(a),
      binaryClosed = new Promise<number>((resolve) =>
        binary.ws.once('close', (code) => resolve(code)),
      );
    binary.ws.send(Buffer.from('binary'));
    expect(await binaryClosed).toBe(1008);
    const giant = await connect(a),
      giantClosed = new Promise<number>((resolve) =>
        giant.ws.once('close', (code) => resolve(code)),
      );
    giant.ws.send('x'.repeat(25 * 1024));
    expect(await giantClosed).toBe(1009);
  });
  it('stops an already connected WebSocket when disabled and resumes it without losing works', async () => {
    const actor = await guest(),
      client = await connect(actor);
    const original = await repo.canvas.read();
    await repo.canvas.atomic((tx) =>
      administerCanvas(tx, {
        action: 'settings',
        revision: tx.board.revision,
        settings: { ...tx.board.settings, enabled: false },
      }),
    );
    hub.notify();
    await client.wait(
      (m) =>
        m.type === 'sync-start' && !(m.board as CanvasBoard).settings.enabled,
    );
    const rejected = note(original.board.epoch);
    client.ws.send(JSON.stringify(rejected));
    expect(
      await client.wait((m) => m.requestId === rejected.requestId),
    ).toMatchObject({ code: 'CANVAS_FROZEN' });
    expect((await repo.canvas.read()).objects).toEqual(original.objects);
    await repo.canvas.atomic((tx) =>
      administerCanvas(tx, {
        action: 'settings',
        revision: tx.board.revision,
        settings: { ...tx.board.settings, enabled: true },
      }),
    );
    hub.notify();
    const allowed = note(original.board.epoch);
    client.ws.send(JSON.stringify(allowed));
    expect(
      await client.wait((m) => m.requestId === allowed.requestId),
    ).toMatchObject({ type: 'ack' });
    client.ws.close();
  });
  it('pushes freeze state immediately and blocks writes after credential revocation or during backup maintenance', async () => {
    const a = await guest(),
      c = await connect(a);
    let { board } = await repo.canvas.read();
    await repo.canvas.atomic((tx) =>
      administerCanvas(tx, {
        action: 'settings',
        revision: board.revision,
        settings: { ...board.settings, frozen: true },
      }),
    );
    hub.notify();
    await c.wait(
      (m) =>
        m.type === 'sync-start' && (m.board as CanvasBoard).settings.frozen,
    );
    const input = note(board.epoch);
    c.ws.send(JSON.stringify(input));
    expect(await c.wait((m) => m.requestId === input.requestId)).toMatchObject({
      code: 'CANVAS_FROZEN',
    });
    board = (await repo.canvas.read()).board;
    await repo.canvas.atomic((tx) =>
      administerCanvas(tx, {
        action: 'settings',
        revision: board.revision,
        settings: { ...board.settings, frozen: false },
      }),
    );
    const authHash = await hash(a.cookie.split('=')[1]!);
    const session = repo.state.sessions.find((s) => s.tokenHash === authHash)!;
    session.tokenHash = 'revoked';
    const closed = new Promise<number>((resolve) =>
      c.ws.once('close', (code) => resolve(code)),
    );
    c.ws.send(JSON.stringify({ ...input, requestId: crypto.randomUUID() }));
    expect(await closed).toBe(1008);
    const b = await guest(),
      second = await connect(b),
      paused = new Promise<number>((resolve) =>
        second.ws.once('close', (code) => resolve(code)),
      );
    await hub.pause();
    expect(await paused).toBe(1012);
    hub.resume();
  });
});

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  'canvas PostgreSQL isolation and backup',
  () => {
    const parent = createPostgresRepository(
        process.env.TEST_DATABASE_URL ?? 'postgres://unused',
      ),
      name = 'snh_canvas_' + crypto.randomUUID().replaceAll('-', ''),
      url = new URL(process.env.TEST_DATABASE_URL ?? 'postgres://unused');
    url.pathname = '/' + name;
    const pg = createPostgresRepository(url.href);
    beforeAll(async () => {
      await parent.client.unsafe(`CREATE DATABASE "${name}"`);
      await pg.initialize(false);
    });
    afterAll(async () => {
      await pg.close();
      await parent.client.unsafe(
        `DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`,
      );
      await parent.close();
    });
    it('serializes competing writers and restores complete art, metadata and snapshots', async () => {
      const other = createPostgresRepository(url.href);
      try {
        const { board } = await pg.repo.canvas.read(),
          a = note(board.epoch),
          b = note(board.epoch, '今天路上没有堵车。');
        const results = await Promise.all([
          pg.repo.canvas.atomic((tx) => applyCanvasCommand(tx, owner, a)),
          other.repo.canvas.atomic((tx) => applyCanvasCommand(tx, owner, b)),
        ]);
        expect(new Set(results.map((r) => r.revision)).size).toBe(2);
        await pg.repo.canvas.atomic((tx) =>
          administerCanvas(tx, { action: 'snapshot', name: '数据库快照' }),
        );
        const snapshot = await pg.repo.backup!.snapshot();
        await pg.repo.backup!.validate(snapshot);
        await pg.repo.backup!.restore(snapshot);
        expect((await pg.repo.canvas.read()).objects).toHaveLength(2);
        expect((await pg.repo.canvas.snapshots())[0]?.count).toBe(2);
      } finally {
        await other.close();
      }
    });
    it('includes canvas and saved snapshots in exact administrator identity-deletion plans', async () => {
      const actor = {
          id: 'owner',
          username: 'canvas-test-owner',
          role: 'owner' as const,
        },
        explorer = pg.repo.admin.database!;
      for (const mode of ['keep', 'cascade'] as const) {
        const identity = crypto.randomUUID(),
          account = crypto.randomUUID();
        await pg.repo.saveSession({
          id: identity,
          tokenHash: crypto.randomUUID(),
          createdAt: Date.now(),
          expiresAt: Date.now() + 60000,
        });
        if (mode === 'cascade')
          await pg.client`insert into accounts(id,user_id,username,password_hash,recovery_hash,created_at,updated_at,password_changed_at,recovery_updated_at) values(${account},${identity},${'u' + account.replaceAll('-', '').slice(0, 20)},'test-hash','test-recovery',1,1,1,1)`;
        const { board } = await pg.repo.canvas.read(),
          input = note(board.epoch);
        await pg.repo.canvas.atomic((tx) =>
          applyCanvasCommand(tx, identity, input),
        );
        const snapshot = await pg.repo.canvas.atomic((tx) =>
          administerCanvas(tx, { action: 'snapshot', name: '身份删除检查' }),
        );
        const table = mode === 'keep' ? 'public.sessions' : 'public.accounts',
          row = (
            await explorer.rows(
              table,
              databaseQuerySchema.parse({
                q: mode === 'keep' ? identity : account,
              }),
            )
          ).items[0]!,
          deletion = {
            operation: 'delete' as const,
            key: row.key,
            revision: row.revision,
            values: {},
            reason: '',
            deletionMode: mode,
          },
          preview = await explorer.impact(table, deletion);
        expect(
          preview.effects.some((e) => e.table === 'public.canvas_objects'),
        ).toBe(true);
        expect(
          preview.effects.some((e) => e.table === 'public.canvas_snapshots'),
        ).toBe(true);
        await explorer.mutate(actor, table, {
          ...deletion,
          impactToken: preview.token,
        });
        const objects = (await pg.repo.canvas.read()).objects,
          saved = await pg.repo.canvas.snapshot(String(snapshot.id!));
        if (mode === 'keep') {
          expect(objects.find((o) => o.id === input.id)).toMatchObject({
            ownerId: null,
            body: input.body,
          });
          expect(
            saved!.objects.find((o) => o.id === input.id)?.ownerId,
          ).toBeNull();
        } else {
          expect(objects.some((o) => o.id === input.id)).toBe(false);
          expect(saved!.objects.some((o) => o.id === input.id)).toBe(false);
        }
      }
    });
  },
);

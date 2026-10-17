import { Hono } from 'hono';
import type { AppConfig } from '@snh/config';
import { DomainError } from '@snh/domain/errors';
import { type Repository } from '@snh/domain';
import { administerCanvas } from '@snh/domain/canvas';
import {
  canvasAdminActionSchema,
  publicCanvasObject,
} from '@snh/contracts/canvas';
import { sign, type ApiEnv } from './security';
import { auditEntry } from '@snh/domain/admin';
import type { AdminActor } from '@snh/contracts/admin';

export type CanvasIdentity = {
  id: string;
  hash: string;
  account: boolean;
  expiresAt: number;
  ip: string;
};
export interface CanvasLive {
  issue(identity: CanvasIdentity): string;
  notify(): void;
  pause?(): Promise<void>;
  resume?(): void;
}
export function createCanvasApp(
  repo: Repository,
  config: AppConfig,
  address: (request: Request) => string,
  live?: CanvasLive,
) {
  return new Hono<ApiEnv>()
    .get('/view', async (c) => {
      const [delta, controls] = await Promise.all([
        repo.canvas.read(),
        repo.admin.controls(),
      ]);
      const board = {
        ...delta.board,
        settings: {
          ...delta.board.settings,
          frozen:
            delta.board.settings.frozen ||
            controls.config.readOnly ||
            !controls.config.submissions,
        },
      };
      return c.json({
        board,
        objects: board.settings.enabled
          ? delta.objects.map((o) => publicCanvasObject(o, c.get('session').id))
          : [],
        realtime: !!live,
      });
    })
    .post('/ticket', async (c) => {
      if (!live) throw new DomainError('CANVAS_OFFLINE', 409);
      const { hash } = await import('./security');
      return c.json({
        ticket: live.issue({
          id: c.get('session').id,
          hash: await hash(c.get('token')),
          account: !!c.get('account'),
          expiresAt: c.get('login')?.expiresAt ?? c.get('session').expiresAt,
          ip: await sign(
            config.SESSION_SECRET,
            'canvas-ip:' + address(c.req.raw),
          ),
        }),
      });
    });
}
export function createCanvasAdminApp(repo: Repository, live?: CanvasLive) {
  return new Hono<{ Variables: ApiEnv['Variables'] & { admin: AdminActor } }>()
    .use('*', async (c, next) => {
      if (c.get('admin').role !== 'owner')
        throw new DomainError('FORBIDDEN', 403);
      await next();
    })
    .get('/', async (c) => {
      const raw = c.req.query('after'),
        after = raw && /^\d{1,10}$/.test(raw) ? Number(raw) : undefined;
      const delta = await repo.canvas.read(after, c.req.query('epoch')),
        snapshots = await repo.canvas.snapshots();
      return c.json({ ...delta, snapshots });
    })
    .get('/snapshots/:id', async (c) => {
      const snapshot = await repo.canvas.snapshot(c.req.param('id'));
      if (!snapshot) throw new DomainError('NOT_FOUND', 404);
      return c.json(snapshot);
    })
    .post('/action', async (c) => {
      const action = canvasAdminActionSchema.parse(await c.req.json());
      const result = await repo.canvas.atomic((tx) =>
        administerCanvas(tx, action),
      );
      await repo.admin.audit(
        auditEntry(
          c.get('admin').username,
          'canvas.' + action.action,
          'canvas',
          'command' in action ? action.command.id : undefined,
          null,
          {
            action: action.action,
            ...('settings' in action ? { settings: action.settings } : {}),
          },
        ),
      );
      live?.notify();
      return c.json(result);
    });
}

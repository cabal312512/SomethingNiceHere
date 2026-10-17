import { Hono, type MiddlewareHandler } from 'hono';
import { DomainError } from '@snh/domain/errors';
import { type Repository } from '@snh/domain';
import { canAdmin } from '@snh/domain/admin';
import type { AdminActor } from '@snh/contracts/admin';
import {
  backupDocumentSchema,
  backupTokenSchema,
  backupRestoreSchema,
  type BackupDocument,
} from '@snh/contracts/admin';
import type { SiteSnapshot } from '../../../packages/domain/src/backup';
import { hash, randomToken, type ApiEnv } from './security';

export const MAX_BACKUP_BYTES = 32 * 1024 * 1024;
const MAX_EXPANDED_BYTES = 128 * 1024 * 1024;
const previewLifetime = 10 * 60 * 1000;
type BackupEnv = {
  Variables: { admin: AdminActor; adminToken: string };
};
type Preview = {
  document: BackupDocument;
  owner: string;
  expiresAt: number;
  bytes: number;
};
const tableCounts = (snapshot: SiteSnapshot) =>
  snapshot.tables.map((table) => ({
    name: table.name,
    rows: table.rows.length,
  }));
const totalRows = (snapshot: SiteSnapshot) =>
  snapshot.tables.reduce((sum, table) => sum + table.rows.length, 0);

async function readLimited(stream: ReadableStream<Uint8Array>, limit: number) {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new DomainError('BACKUP_TOO_LARGE');
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

export function createBackupFeature(
  repo: Repository,
  realtime?: { pause?(): Promise<void>; resume?(): void },
) {
  const previews = new Map<string, Preview>();
  let restoring = false;
  let activeRequests = 0;
  let notifyIdle: (() => void) | undefined;
  const guard: MiddlewareHandler<ApiEnv> = async (c, next) => {
    if (restoring)
      return c.json(
        { error: { code: 'BACKUP_BUSY', requestId: c.get('requestId') } },
        503,
      );
    activeRequests++;
    try {
      await next();
    } finally {
      activeRequests--;
      if (activeRequests <= 1) notifyIdle?.();
    }
  };
  async function exclusively<T>(action: () => Promise<T>): Promise<T> {
    if (restoring) throw new DomainError('BACKUP_BUSY', 409);
    restoring = true;
    try {
      if (activeRequests > 1)
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new DomainError('BACKUP_BUSY', 409)),
            15000,
          );
          notifyIdle = () => {
            clearTimeout(timeout);
            resolve();
          };
        });
      await realtime?.pause?.();
      return await action();
    } finally {
      realtime?.resume?.();
      notifyIdle = undefined;
      restoring = false;
    }
  }
  const repository = () => {
    if (!repo.backup) throw new DomainError('BACKUP_UNAVAILABLE', 409);
    return repo.backup;
  };
  const cleanup = () => {
    for (const [token, preview] of previews)
      if (preview.expiresAt <= Date.now()) previews.delete(token);
  };
  async function staged(token: string, adminToken: string) {
    cleanup();
    const preview = previews.get(token);
    if (!preview || preview.owner !== (await hash(adminToken)))
      throw new DomainError('BACKUP_EXPIRED', 409);
    return preview;
  }
  const app = new Hono<BackupEnv>()
    .use('*', async (c, next) => {
      canAdmin(c.get('admin'), 'database');
      await next();
    })
    .get('/', async (c) => {
      const snapshot = await repository().snapshot();
      return c.json({
        formatVersion: 1,
        storage: snapshot.storage,
        tables: tableCounts(snapshot),
        totalRows: totalRows(snapshot),
        importLimitBytes: MAX_BACKUP_BYTES,
      });
    })
    .post('/export', async (c) => {
      const snapshot = await repository().snapshot();
      const body = {
        format: 'snh-site-backup' as const,
        formatVersion: 1 as const,
        createdAt: Date.now(),
        snapshot,
      };
      const document = { ...body, checksum: await hash(JSON.stringify(body)) };
      const plain = new TextEncoder().encode(JSON.stringify(document));
      if (plain.byteLength > MAX_EXPANDED_BYTES)
        throw new DomainError('BACKUP_TOO_LARGE');
      const compressed = await readLimited(
        new Blob([plain.buffer])
          .stream()
          .pipeThrough(new CompressionStream('gzip')),
        MAX_BACKUP_BYTES,
      );
      const timestamp = new Date(body.createdAt)
        .toISOString()
        .replace(/[:.]/g, '-');
      c.header('Content-Type', 'application/gzip');
      c.header(
        'Content-Disposition',
        `attachment; filename="something-nice-here-${timestamp}.snh-backup.json.gz"`,
      );
      c.header('Cache-Control', 'no-store, private');
      c.header('Content-Length', String(compressed.byteLength));
      return c.body(compressed);
    })
    .post('/preview', async (c) => {
      cleanup();
      const compressed = new Uint8Array(await c.req.arrayBuffer());
      if (compressed.byteLength > MAX_BACKUP_BYTES)
        throw new DomainError('BACKUP_TOO_LARGE');
      if (compressed[0] !== 0x1f || compressed[1] !== 0x8b)
        throw new DomainError('BACKUP_INVALID');
      let document: BackupDocument;
      let plain: Uint8Array;
      try {
        plain = await readLimited(
          new Blob([compressed.buffer])
            .stream()
            .pipeThrough(new DecompressionStream('gzip')),
          MAX_EXPANDED_BYTES,
        );
        const raw = JSON.parse(
          new TextDecoder('utf-8', { fatal: true }).decode(plain),
        );
        if (
          raw?.format === 'snh-site-backup' &&
          typeof raw.formatVersion === 'number' &&
          raw.formatVersion !== 1
        )
          throw new DomainError('BACKUP_INCOMPATIBLE');
        backupDocumentSchema.parse(raw);
        document = raw as BackupDocument;
        const { format, formatVersion, createdAt, snapshot } = document;
        const checksum = await hash(
          JSON.stringify({ format, formatVersion, createdAt, snapshot }),
        );
        if (checksum !== document.checksum)
          throw new DomainError('BACKUP_INVALID');
      } catch (error) {
        if (error instanceof DomainError) throw error;
        throw new DomainError('BACKUP_INVALID');
      }
      await repository().validate(document.snapshot);
      const owner = await hash(c.get('adminToken'));
      for (const [token, previous] of previews)
        if (previous.owner === owner) previews.delete(token);
      const stagedBytes = [...previews.values()].reduce(
        (sum, preview) => sum + preview.bytes,
        0,
      );
      if (
        previews.size >= 2 ||
        stagedBytes + plain.byteLength > MAX_EXPANDED_BYTES
      )
        throw new DomainError('BACKUP_BUSY', 409);
      const current = await repository().snapshot();
      const token = randomToken();
      const expiresAt = Date.now() + previewLifetime;
      previews.set(token, {
        document,
        owner,
        expiresAt,
        bytes: plain.byteLength,
      });
      return c.json({
        token,
        expiresAt,
        createdAt: document.createdAt,
        storage: document.snapshot.storage,
        tables: tableCounts(document.snapshot),
        totalRows: totalRows(document.snapshot),
        currentTables: tableCounts(current),
        warnings: [
          '确认后将用备份完整替换当前站点数据；备份之后新增或修改的内容会被覆盖。',
          '账号和后台需要重新登录；匿名身份、恢复凭据及账号密码会保留。',
          '数据库结构和迁移记录、服务器配置、静态图片及浏览器本地数据不包含在此文件中。',
        ],
      });
    })
    .delete('/preview', async (c) => {
      const { token } = backupTokenSchema.parse(await c.req.json());
      await staged(token, c.get('adminToken'));
      previews.delete(token);
      return c.json({ ok: true });
    })
    .post('/restore', async (c) => {
      const { token } = backupRestoreSchema.parse(await c.req.json());
      const preview = await staged(token, c.get('adminToken'));
      return exclusively(async () => {
        // Consume before awaiting storage: concurrent requests cannot replay it.
        previews.delete(token);
        try {
          await repository().restore(preview.document.snapshot);
        } catch (error) {
          if (error instanceof DomainError) throw error;
          throw new DomainError('BACKUP_RESTORE_FAILED');
        }
        previews.clear();
        return c.json({
          restored: true,
          tables: preview.document.snapshot.tables.length,
          rows: totalRows(preview.document.snapshot),
        });
      });
    });
  return { app, guard };
}

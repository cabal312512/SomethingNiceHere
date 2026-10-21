import { gzipSync, gunzipSync } from 'node:zlib';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createApp } from '../../apps/api/src/app';
import { openChallenge } from '../../apps/api/src/captcha';
import { passwordHash, verifyPassword } from '../../apps/api/src/password';
import { hash } from '../../apps/api/src/security';
import { parseEnv } from '../../packages/config/src/env';
import {
  contributionSchema,
  profileSchema,
} from '../../packages/contracts/src';
import { siteConfigSchema } from '../../packages/contracts/src/admin';
import {
  MemoryRepository,
  type Store,
} from '../../packages/database/src/memory';
import { seedContent } from '../../packages/database/src/seed';
import { postgresBackup } from '../../packages/database/src/backup-postgres';
import type { SiteSnapshot } from '../../packages/domain/src/backup';

const origin = 'https://backup-test.example';
const username = 'backup-test-owner';
const password = 'backup-test-password-only';
const restoreMarker = 'restore-fixture-marker';
const guestToken = 'a'.repeat(64);
const accountToken = 'b'.repeat(64);
let encoded: string;
type Auth = { cookie: string; csrf: string };
type BackupFile = {
  format: 'snh-site-backup';
  formatVersion: number;
  createdAt: number;
  snapshot: SiteSnapshot;
  checksum: string;
};

class FailingRepository extends MemoryRepository {
  failRestore = false;
  protected override async persist() {
    if (this.failRestore && this.state.seededBatches?.includes(restoreMarker))
      throw new Error('Injected backup persistence failure');
  }
}

// Request limits and audit entries legitimately change while using the API.
function businessState(state: Store) {
  return structuredClone({
    sessions: state.sessions,
    credentials: state.credentials,
    content: state.content,
    borrows: state.borrows,
    receipts: state.receipts,
    reports: state.reports,
    accounts: state.accounts,
    tags: state.tags,
    seededBatches: state.seededBatches,
    siteControls: state.siteControls,
  });
}

async function seedFixture(repo: MemoryRepository) {
  const now = Date.now();
  const guestId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const accountId = crypto.randomUUID();
  const profile = profileSchema.parse({
    origin: { mode: 'custom', label: '测试窗边' },
    terms: { mood: ['慢慢来'], category: [], condition: [] },
    termLinks: [{ scope: 'mood', term: '慢慢来', target: 'tired' }],
  });
  repo.state.sessions = [
    {
      id: guestId,
      tokenHash: await hash(guestToken),
      createdAt: now,
      expiresAt: now + 86400000,
      profile,
      geo: { country: 'CN', region: '测试区域' },
    },
    {
      id: userId,
      tokenHash: await hash('c'.repeat(64)),
      createdAt: now,
      expiresAt: 0,
      profile: profileSchema.parse({}),
    },
  ];
  repo.state.credentials = [
    {
      sessionId: guestId,
      tokenHash: await hash('d'.repeat(64)),
      kind: 'browser',
      createdAt: now,
    },
    {
      sessionId: guestId,
      tokenHash: await hash('e'.repeat(64)),
      kind: 'recovery',
      createdAt: now,
    },
  ];
  repo.state.accounts = [
    {
      id: accountId,
      userId,
      username: 'backup-fixture-user',
      email: 'backup-fixture@example.test',
      passwordHash: encoded,
      recoveryHash: await hash('f'.repeat(64)),
      version: 4,
      createdAt: now,
      updatedAt: now,
      passwordChangedAt: now,
      recoveryUpdatedAt: now,
    },
  ];
  repo.state.authSessions = [
    {
      id: crypto.randomUUID(),
      accountId,
      tokenHash: await hash(accountToken),
      credentialVersion: 4,
      device: 'Backup test browser',
      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + 86400000,
    },
  ];
  const {
    website: _website,
    delayDays: _delayDays,
    ...contribution
  } = contributionSchema.parse({
    kind: 'borrow',
    locale: 'zh',
    title: '备份测试的一杯水',
    body: '在窗边安静地喝一杯水。',
  });
  const post = {
    ...contribution,
    id: crypto.randomUUID(),
    ownerId: userId,
    seed: false,
    status: 'published' as const,
    createdAt: now,
    availableAt: now,
    version: 7,
    originSnapshot: { country: 'CN', label: '测试窗边', custom: true },
    provenance: { origin: 'user' as const, adminEdited: true, editedAt: now },
  };
  repo.state.content = [
    post,
    { ...post, id: crypto.randomUUID(), status: 'deleted' },
    { ...post, id: crypto.randomUUID(), locale: 'other', ownerId: null },
    structuredClone(seedContent[0]!),
  ];
  const borrowId = crypto.randomUUID();
  repo.state.borrows = [
    {
      id: borrowId,
      sessionId: guestId,
      contentId: post.id,
      completed: true,
      receipt: '',
      status: 'published',
      createdAt: now,
      version: 2,
    },
  ];
  repo.state.receipts = [
    {
      id: crypto.randomUUID(),
      borrowId,
      body: '喝完水，天也亮了一点。',
      status: 'deleted',
      reviewFlags: [],
      createdAt: now,
      version: 3,
      originSnapshot: { label: '测试窗边', custom: true },
      provenance: { origin: 'user', adminEdited: true, editedAt: now },
    },
  ];
  repo.state.reports = [
    {
      sessionId: guestId,
      contentId: post.id,
      reason: 'spam',
      createdAt: now,
      resolution: 'resolved',
      resolvedAt: now,
    },
  ];
  const tag = await repo.tags.suggest({
    scope: 'mood',
    value: '备份中的慢时光',
    locale: 'zh',
  });
  Object.assign(
    repo.state.tags!.find((row) => row.id === tag.id)!,
    {
      status: 'deleted',
      locale: 'other',
      provenance: { origin: 'user', adminEdited: true, editedAt: now },
    },
  );
  repo.state.seededBatches = [restoreMarker];
  repo.state.siteControls = {
    version: 5,
    config: siteConfigSchema.parse({ readOnly: true, sameLanguagePercent: 65 }),
  };
  repo.state.adminAudit = [
    {
      id: crypto.randomUUID(),
      actor: username,
      action: 'fixture',
      target: 'content',
      targetId: post.id,
      before: { status: 'pending' },
      after: { status: 'published' },
      reason: '测试记录',
      createdAt: now,
    },
  ];
}

beforeAll(async () => {
  encoded = await passwordHash(password);
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('backup language compatibility', () => {
  it('accepts exact pre-other schema fingerprints for local and PostgreSQL backups', async () => {
    const repo = new MemoryRepository();
    const current = await repo.backup.snapshot();
    const previous = {
      ...current,
      // Captured from the actual schema before adding the fifth content locale.
      schema:
        '5e3cadc413672c562841e7b0ff6d245c14ff9ebfb3591411520640a04f1fa19f',
    };
    expect(current.schema).not.toBe(previous.schema);
    await expect(repo.backup.validate(previous)).resolves.toBeUndefined();
    await repo.backup.restore(previous);
    expect((await repo.backup.snapshot()).tables).toEqual(current.tables);

    // Validation reads no database; empty tables still exercise the historical
    // PostgreSQL fingerprint, table allowlist and shape checks.
    const postgres = postgresBackup({} as Parameters<typeof postgresBackup>[0]);
    await expect(
      postgres.validate({
        storage: 'postgres',
        schema:
          'e09d547829d5eab7623365e8f61834ecb74d335a05bd55425599f971a3c91e10',
        tables: current.tables.map(({ name }) => ({ name, rows: [] })),
      }),
    ).resolves.toBeUndefined();
    await expect(
      repo.backup.validate({
        ...previous,
        schema: 'unrelated-schema',
      }),
    ).rejects.toMatchObject({ code: 'BACKUP_INCOMPATIBLE' });
  });

  it('still rejects unknown language codes instead of silently reclassifying backups', async () => {
    const repo = new MemoryRepository();
    repo.state.content = [
      { ...structuredClone(seedContent[0]!), ownerId: null },
    ];
    const snapshot = await repo.backup.snapshot();
    snapshot.tables.find((table) => table.name === 'content')!.rows[0]!.locale =
      'fr';
    await expect(repo.backup.validate(snapshot)).rejects.toMatchObject({
      code: 'BACKUP_INVALID',
    });
  });

  it('bounds the discovery percentage while allowing historical configs without it', async () => {
    const repo = new MemoryRepository();
    repo.state.siteControls = {
      version: 0,
      config: siteConfigSchema.parse({ sameLanguagePercent: 65 }),
    };
    const snapshot = await repo.backup.snapshot();
    const config = snapshot.tables.find(
      (table) => table.name === 'site_controls',
    )!.rows[0]!.config as Record<string, unknown>;
    for (const invalid of [-1, 101, 3.5, '80']) {
      config.sameLanguagePercent = invalid;
      await expect(repo.backup.validate(snapshot)).rejects.toMatchObject({
        code: 'BACKUP_INVALID',
      });
    }
    delete config.sameLanguagePercent;
    await expect(repo.backup.validate(snapshot)).resolves.toBeUndefined();
  });
});

describe('owner site backups', () => {
  let repo: FailingRepository;
  let app: ReturnType<typeof createApp>;
  beforeEach(async () => {
    repo = new FailingRepository();
    await seedFixture(repo);
    app = createApp({
      repo,
      config: parseEnv({
        APP_ENV: 'production',
        APP_ORIGIN: origin,
        DATABASE_URL: 'postgres://unused',
        SESSION_SECRET: 'backup-test-secret-at-least-32-characters',
        ADMIN_USERNAME: username,
        ADMIN_PASSWORD_HASH: encoded,
      }),
      clientAddress: () => crypto.randomUUID(),
    });
  });
  const send = (path: string, body: unknown, auth?: Auth, method = 'POST') =>
    app.request(`/api/admin${path}`, {
      method,
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...(auth ? { Cookie: auth.cookie, 'X-CSRF-Token': auth.csrf } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const upload = (
    bytes: Uint8Array,
    auth?: Auth,
    headers: Record<string, string> = {},
    path = '/api/admin/backup/preview',
    method = 'POST',
  ) =>
    app.request(path, {
      method,
      headers: {
        Origin: origin,
        'Content-Type': 'application/gzip',
        ...(auth ? { Cookie: auth.cookie, 'X-CSRF-Token': auth.csrf } : {}),
        ...headers,
      },
      body: Uint8Array.from(bytes).buffer,
    });
  async function login(): Promise<Auth> {
    const issued = await send('/captcha', undefined, undefined, 'GET'),
      proof = await issued.json(),
      answer = (
        await openChallenge(
          'backup-test-secret-at-least-32-characters',
          proof.challenge,
        )
      ).answer;
    const response = await send(
      '/login',
      { username, password, challenge: proof.challenge, captcha: answer },
      { cookie: issued.headers.get('set-cookie')!.split(';')[0]!, csrf: '' },
    );
    expect(response.status).toBe(200);
    return {
      cookie: response.headers.get('set-cookie')!.split(';')[0]!,
      csrf: (await response.json()).csrf,
    };
  }
  async function exported(auth: Auth) {
    const response = await send('/backup/export', {}, auth);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/gzip');
    expect(response.headers.get('content-disposition')).toContain('.gz');
    const bytes = new Uint8Array(await response.arrayBuffer());
    return {
      bytes,
      file: JSON.parse(gunzipSync(bytes).toString('utf8')) as BackupFile,
    };
  }
  async function rewrite(
    bytes: Uint8Array,
    change: (file: BackupFile) => void,
    reseal = true,
  ) {
    const file = JSON.parse(gunzipSync(bytes).toString('utf8')) as BackupFile;
    change(file);
    if (reseal) {
      const { format, formatVersion, createdAt, snapshot } = file;
      file.checksum = await hash(
        JSON.stringify({ format, formatVersion, createdAt, snapshot }),
      );
    }
    return gzipSync(JSON.stringify(file));
  }
  async function stage(bytes: Uint8Array, auth: Auth) {
    const response = await upload(bytes, auth);
    expect(response.status).toBe(200);
    return await response.json();
  }

  it('requires owner authentication, CSRF and same-origin uploads, with gzip accepted only for POST preview', async () => {
    const bytes = gzipSync('{}');
    expect((await send('/backup', undefined, undefined, 'GET')).status).toBe(
      403,
    );
    expect((await send('/backup/export', {})).status).toBe(403);
    expect((await upload(bytes)).status).toBe(403);
    expect(
      (await send('/backup/restore', { token: 'a'.repeat(64), confirm: true }))
        .status,
    ).toBe(403);
    expect(
      (
        await send(
          '/backup/preview',
          { token: 'a'.repeat(64) },
          undefined,
          'DELETE',
        )
      ).status,
    ).toBe(403);
    const auth = await login();
    expect((await upload(bytes, { ...auth, csrf: '' })).status).toBe(403);
    expect(
      (await send('/backup/export', {}, { ...auth, csrf: 'incorrect' })).status,
    ).toBe(403);
    expect(
      (await upload(bytes, auth, { Origin: 'https://untrusted.example' }))
        .status,
    ).toBe(403);
    expect(
      (await upload(bytes, auth, { 'Sec-Fetch-Site': 'cross-site' })).status,
    ).toBe(403);
    repo.state.adminSessions![0]!.actor.role = 'moderator';
    expect((await send('/backup', undefined, auth, 'GET')).status).toBe(403);
    expect((await upload(bytes, auth)).status).toBe(403);
    repo.state.adminSessions![0]!.actor.role = 'owner';
    expect(
      (await upload(bytes, auth, {}, '/api/admin/backup/export')).status,
    ).toBe(415);
    expect(
      (await upload(bytes, auth, {}, '/api/admin/backup/preview/')).status,
    ).toBe(415);
    expect(
      (await upload(bytes, auth, {}, '/api/admin/backup/preview', 'PUT'))
        .status,
    ).toBe(415);
  });

  it('exports every data class, previews without changes, replaces site data after confirmation and invalidates imported logins', async () => {
    const auth = await login();
    const otherAdmin = await login();
    const expected = businessState(repo.state);
    const infoResponse = await send('/backup', undefined, auth, 'GET');
    expect(infoResponse.status).toBe(200);
    const info = await infoResponse.json();
    expect(info).toMatchObject({
      storage: 'local',
      importLimitBytes: 32 * 1024 * 1024,
    });
    expect(info.totalRows).toBe(
      info.tables.reduce(
        (sum: number, table: { rows: number }) => sum + table.rows,
        0,
      ),
    );
    const { bytes, file } = await exported(auth);
    const { format, formatVersion, createdAt, snapshot } = file;
    expect({ format, formatVersion }).toEqual({
      format: 'snh-site-backup',
      formatVersion: 1,
    });
    expect(createdAt).toBeGreaterThan(0);
    expect(file.checksum).toBe(
      await hash(
        JSON.stringify({ format, formatVersion, createdAt, snapshot }),
      ),
    );
    expect(snapshot.storage).toBe('local');
    expect(new Set(snapshot.tables.map((table) => table.name))).toEqual(
      new Set([
        'shared_canvas',
        'canvas_objects',
        'canvas_snapshots',
        'sessions',
        'credentials',
        'content',
        'borrows',
        'receipts',
        'reports',
        'accounts',
        'auth_sessions',
        'admin_sessions',
        'admin_audit',
        'site_controls',
        'seed_batches',
        'rate_limits',
        'tags',
        'relay_workspace',
        'journal_entries',
        'daily_habitats',
      ]),
    );
    expect(JSON.stringify(snapshot)).toContain('backup-fixture@example.test');
    expect(JSON.stringify(snapshot)).toContain(encoded);
    const preview = await stage(bytes, auth);
    expect(preview).toMatchObject({ createdAt, storage: 'local' });
    expect(preview.tables).toEqual(
      snapshot.tables.map((table) => ({
        name: table.name,
        rows: table.rows.length,
      })),
    );
    expect(preview.totalRows).toBe(
      snapshot.tables.reduce((sum, table) => sum + table.rows.length, 0),
    );
    expect(preview.currentTables).toBeInstanceOf(Array);
    expect(preview.warnings).toBeInstanceOf(Array);
    expect(preview.expiresAt).toBeGreaterThan(Date.now());
    expect(businessState(repo.state)).toEqual(expected);

    repo.state.content = [];
    repo.state.sessions = [];
    repo.state.accounts = [];
    repo.state.credentials = [];
    repo.state.borrows = [];
    repo.state.receipts = [];
    repo.state.reports = [];
    repo.state.tags = [];
    repo.state.seededBatches = ['current-only-marker'];
    repo.state.siteControls = {
      version: 0,
      config: siteConfigSchema.parse({}),
    };
    expect(
      (await send('/backup/restore', { token: preview.token }, auth)).status,
    ).toBe(400);
    expect(repo.state.content).toEqual([]);
    const restored = await send(
      '/backup/restore',
      { token: preview.token, confirm: true },
      auth,
    );
    expect(restored.status).toBe(200);
    expect(await restored.json()).toMatchObject({
      restored: true,
      tables: snapshot.tables.length,
      rows: preview.totalRows,
    });
    expect(businessState(repo.state)).toEqual(expected);
    expect(repo.state.adminAudit).toEqual(
      snapshot.tables.find((table) => table.name === 'admin_audit')!.rows,
    );
    expect(repo.state.limits).toEqual(
      Object.fromEntries(
        snapshot.tables
          .find((table) => table.name === 'rate_limits')!
          .rows.map(({ key, count, expiresAt }) => [key, { count, expiresAt }]),
      ),
    );
    expect(repo.state.authSessions).toEqual([]);
    expect(repo.state.adminSessions).toEqual([]);
    expect(
      await repo.accounts.session(await hash(accountToken)),
    ).toBeUndefined();
    expect(await repo.session(await hash(guestToken))).toMatchObject({
      id: expected.sessions[0]!.id,
    });
    expect(
      await repo.recovery(expected.credentials![1]!.tokenHash),
    ).toMatchObject({ id: expected.sessions[0]!.id });
    expect(
      await verifyPassword(password, repo.state.accounts![0]!.passwordHash),
    ).toBe(true);
    expect((await send('/backup', undefined, otherAdmin, 'GET')).status).toBe(
      403,
    );
    expect((await send('/backup', undefined, auth, 'GET')).status).toBe(403);
    const newAuth = await login();
    const replay = await send(
      '/backup/restore',
      { token: preview.token, confirm: true },
      newAuth,
    );
    expect((await replay.json()).error.code).toBe('BACKUP_EXPIRED');
  });

  it('rejects malformed, checksum-edited, incompatible and oversized uploads while preserving site data', async () => {
    const auth = await login();
    const { bytes } = await exported(auth);
    const expected = businessState(repo.state);
    const edited = await rewrite(
      bytes,
      (file) => {
        file.snapshot.tables.find((table) => table.name === 'sessions')!.rows =
          [];
      },
      false,
    );
    const incompatible = await rewrite(bytes, (file) => {
      file.formatVersion = 99;
    });
    const foreignSchema = await rewrite(bytes, (file) => {
      file.snapshot.schema = 'unsupported-schema';
    });
    for (const [invalid, code] of [
      [new TextEncoder().encode('not gzip'), 'BACKUP_INVALID'],
      [gzipSync('{'), 'BACKUP_INVALID'],
      [edited, 'BACKUP_INVALID'],
      [incompatible, 'BACKUP_INCOMPATIBLE'],
      [foreignSchema, 'BACKUP_INCOMPATIBLE'],
    ] as const) {
      const response = await upload(invalid, auth);
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect((await response.json()).error.code).toBe(code);
      expect(businessState(repo.state)).toEqual(expected);
    }
    const oversized = await upload(bytes, auth, {
      'Content-Length': String(32 * 1024 * 1024 + 1),
    });
    expect(oversized.status).toBe(413);
    expect((await oversized.json()).error.code).toBe('BODY_TOO_LARGE');
    expect(businessState(repo.state)).toEqual(expected);
  });

  it('binds preview tokens to the login that staged them and discards staged uploads', async () => {
    const auth = await login();
    const other = await login();
    const { bytes } = await exported(auth);
    const preview = await stage(bytes, auth);
    const expected = businessState(repo.state);
    const denied = await send(
      '/backup/restore',
      { token: preview.token, confirm: true },
      other,
    );
    expect((await denied.json()).error.code).toBe('BACKUP_EXPIRED');
    expect(businessState(repo.state)).toEqual(expected);
    expect(
      (await send('/backup/preview', { token: preview.token }, auth, 'DELETE'))
        .status,
    ).toBe(200);
    const discarded = await send(
      '/backup/restore',
      { token: preview.token, confirm: true },
      auth,
    );
    expect((await discarded.json()).error.code).toBe('BACKUP_EXPIRED');
    expect(businessState(repo.state)).toEqual(expected);
  });

  it('expires previews after ten minutes without changing current data', async () => {
    const auth = await login();
    const { bytes } = await exported(auth);
    const started = Date.now();
    const preview = await stage(bytes, auth);
    expect(preview.expiresAt - started).toBeLessThanOrEqual(
      10 * 60 * 1000 + 1000,
    );
    const expected = businessState(repo.state);
    vi.spyOn(Date, 'now').mockReturnValue(preview.expiresAt + 1);
    const expired = await send(
      '/backup/restore',
      { token: preview.token, confirm: true },
      auth,
    );
    expect((await expired.json()).error.code).toBe('BACKUP_EXPIRED');
    expect(businessState(repo.state)).toEqual(expected);
  });

  it('rolls back the complete replacement when persistence fails and keeps the current login valid', async () => {
    const auth = await login();
    const { bytes } = await exported(auth);
    repo.state.seededBatches = ['current-only-marker'];
    repo.state.content = repo.state.content
      .slice(0, 1)
      .map((row) => ({ ...row, title: '当前数据不能丢失' }));
    const preview = await stage(bytes, auth);
    const originalState = repo.state;
    const expected = businessState(repo.state);
    repo.failRestore = true;
    const response = await send(
      '/backup/restore',
      { token: preview.token, confirm: true },
      auth,
    );
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect((await response.json()).error.code).toBe('BACKUP_RESTORE_FAILED');
    expect(repo.state).toBe(originalState);
    expect(businessState(repo.state)).toEqual(expected);
    expect(repo.state.authSessions).toHaveLength(1);
    expect((await send('/backup', undefined, auth, 'GET')).status).toBe(200);
  });
});

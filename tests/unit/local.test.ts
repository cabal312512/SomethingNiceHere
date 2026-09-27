import { it, expect } from 'vitest';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { LocalRepository } from '../../packages/database/src/local';
import { seedContent } from '../../packages/database/src/seed';
it('persists concurrent writes and reloads data without losing future letters', async () => {
  const root = resolve('.cache/test-local');
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(resolve(root, 'store-'));
  if (dirname(resolve(directory)) !== root)
    throw new Error('Unexpected cleanup path');
  try {
    const path = resolve(directory, 'garden.json');
    const repo = await LocalRepository.open(path);
    // Reopening must not resurrect removed seeds or undo existing moderation.
    const removed = repo.state.content.pop()!;
    repo.state.content[0]!.status = 'rejected';
    const old = {
      id: crypto.randomUUID(),
      tokenHash: 'expired',
      createdAt: Date.now() - 31 * 86400000,
      expiresAt: Date.now() - 86400000,
    };
    await repo.saveSession(old);
    const future = {
      ...seedContent[0]!,
      id: crypto.randomUUID(),
      kind: 'letter' as const,
      ownerId: old.id,
      availableAt: Date.now() + 89 * 86400000,
    };
    await Promise.all([
      repo.insertContent(future),
      ...Array.from({ length: 5 }, () =>
        repo.insertContent({ ...seedContent[0]!, id: crypto.randomUUID() }),
      ),
    ]);
    const again = await LocalRepository.open(path);
    expect(again.state.content).toHaveLength(seedContent.length + 5);
    expect(await again.content(removed.id)).toBeUndefined();
    expect((await again.content(seedContent[0]!.id))?.status).toBe('rejected');
    expect(await again.content(future.id)).toBeDefined();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

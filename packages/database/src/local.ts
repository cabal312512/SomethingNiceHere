import { readFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { MemoryRepository, type Store } from './memory';
import { seedContent } from './seed';
export class LocalRepository extends MemoryRepository {
  private queue: Promise<void> = Promise.resolve();
  private constructor(
    private path: string,
    state: Store,
  ) {
    super(state);
  }
  static async open(path: string) {
    await mkdir(dirname(path), { recursive: true });
    let state: Store;
    try {
      state = JSON.parse(await readFile(path, 'utf8')) as Store;
      if (state.version !== 1 || !Array.isArray(state.content))
        throw new Error(
          'Unsupported local store; preserve file and restore backup.',
        );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      state = {
        version: 1,
        sessions: [],
        content: structuredClone(seedContent),
        borrows: [],
        reports: [],
        limits: {},
      };
    }
    const knownIds = new Set(state.content.map((item) => item.id));
    const additions = seedContent.filter((item) => !knownIds.has(item.id));
    state.content.push(...structuredClone(additions));
    const repository = new LocalRepository(path, state);
    if (additions.length) await repository.persist();
    return repository;
  }
  protected override async persist() {
    const snapshot = JSON.stringify(this.state);
    this.queue = this.queue
      .catch(() => {})
      .then(async () => {
        await writeFile(`${this.path}.tmp`, snapshot, { mode: 0o600 });
        await rename(`${this.path}.tmp`, this.path);
      });
    await this.queue;
  }
}

import { readFile, mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { MemoryRepository, type Store } from './memory';
import { seedContent, STARTER_CONTENT_BATCH } from './seed';
import { seedTags } from './tag-seeds';
import { reviseStarterTitles, STARTER_TITLE_BATCH } from './starter-titles';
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
    const initializeSeed = !state.seededBatches?.includes(
      STARTER_CONTENT_BATCH,
    );
    if (initializeSeed) {
      const oldIds = new Set(
        state.content.filter((row) => row.seed).map((row) => row.id),
      );
      state.content = state.content.filter((row) => !row.seed);
      const oldBorrows = new Set(
        state.borrows
          .filter((row) => oldIds.has(row.contentId))
          .map((row) => row.id),
      );
      state.borrows = state.borrows.filter((row) => !oldIds.has(row.contentId));
      state.reports = state.reports.filter((row) => !oldIds.has(row.contentId));
      if (state.receipts)
        state.receipts = state.receipts.filter(
          (row) => !oldBorrows.has(row.borrowId),
        );
      if (state.tags) {
        const userTags = state.tags.filter(
          (row) => row.provenance.origin !== 'seed',
        );
        const known = new Set(
          userTags.map((row) => `${row.scope}:${row.normalized}`),
        );
        state.tags = [
          ...userTags,
          ...seedTags().filter(
            (row) => !known.has(`${row.scope}:${row.normalized}`),
          ),
        ];
      }

      const knownIds = new Set(state.content.map((item) => item.id));
      state.content.push(
        ...structuredClone(
          seedContent.filter((item) => !knownIds.has(item.id)),
        ),
      );
      (state.seededBatches ??= []).push(STARTER_CONTENT_BATCH);
    }
    const initializeTitles =
      !state.seededBatches?.includes(STARTER_TITLE_BATCH);
    if (initializeTitles) {
      reviseStarterTitles(state.content);
      (state.seededBatches ??= []).push(STARTER_TITLE_BATCH);
    }
    const initializeTags = !state.tags;
    const initializeAccounts = !state.accounts || !state.receipts;
    const repository = new LocalRepository(path, state);
    if (
      initializeSeed ||
      initializeTitles ||
      initializeTags ||
      initializeAccounts
    )
      await repository.persist();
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

import { readFile } from 'node:fs/promises';
import {
  createPostgresRepository,
  toRow,
} from '../packages/database/src/postgres';
import {
  sessions,
  content,
  borrows,
  reports,
  credentials,
} from '../packages/database/src/schema';
import type { Store } from '../packages/database/src/memory';
if (!process.env.DATABASE_URL)
  throw new Error('Set DATABASE_URL before importing.');
const connection = createPostgresRepository(process.env.DATABASE_URL);
try {
  await connection.initialize(false);
  const state = JSON.parse(
    await readFile('.data/garden.json', 'utf8'),
  ) as Store;
  if (
    state.version !== 1 ||
    !Array.isArray(state.sessions) ||
    !Array.isArray(state.content)
  )
    throw new Error('Unsupported local data file.');
  await connection.db.transaction(async (tx) => {
    if (state.sessions.length)
      await tx.insert(sessions).values(state.sessions).onConflictDoNothing();
    if (state.content.length)
      await tx
        .insert(content)
        .values(state.content.map(toRow))
        .onConflictDoNothing();
    if (state.borrows.length)
      await tx.insert(borrows).values(state.borrows).onConflictDoNothing();
    if (state.reports.length)
      await tx.insert(reports).values(state.reports).onConflictDoNothing();
    if (state.credentials?.length)
      await tx
        .insert(credentials)
        .values(state.credentials)
        .onConflictDoNothing();
  });
  await connection.initialize();
  console.info(
    JSON.stringify({
      event: 'local_data_imported',
      identities: state.sessions.length,
      contributions: state.content.length,
      interactions: state.borrows.length,
      sourcePreserved: true,
    }),
  );
} finally {
  await connection.close();
}

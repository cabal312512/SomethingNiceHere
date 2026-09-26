import {
  createPostgresRepository,
  toRow,
} from '../packages/database/src/postgres';
import { content } from '../packages/database/src/schema';
import { seedContent } from '../packages/database/src/seed';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
if (!process.env.DATABASE_URL)
  throw new Error('Set DATABASE_URL in .env before running database commands.');
const connection = createPostgresRepository(process.env.DATABASE_URL);
try {
  if (process.argv[2] === 'setup') await connection.initialize();
  else if (process.argv[2] === 'migrate')
    await migrate(connection.db, {
      migrationsFolder: './packages/database/migrations',
    });
  else if (process.argv[2] === 'seed')
    await connection.db
      .insert(content)
      .values(seedContent.map(toRow))
      .onConflictDoNothing();
  else throw new Error('Expected setup, migrate or seed');
  console.info('Database command completed.');
} finally {
  await connection.close();
}

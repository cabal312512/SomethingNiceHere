import { createPostgresRepository } from '../packages/database/src/postgres';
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
  else if (process.argv[2] === 'seed') await connection.initialize();
  else throw new Error('Expected setup, migrate or seed');
  console.info('Database command completed.');
} finally {
  await connection.close();
}

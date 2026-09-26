import { createPostgresRepository } from '../packages/database/src/postgres';
if (!process.env.DATABASE_URL)
  throw new Error('DATABASE_URL is not configured.');
const connection = createPostgresRepository(process.env.DATABASE_URL);
try {
  const [server] =
    await connection.client`SELECT current_database() AS database, version() AS version`;
  const content =
    await connection.client`SELECT locale,kind,count(*)::integer AS total,count(*) FILTER (WHERE payload->>'seed'='true')::integer AS demo FROM content GROUP BY locale,kind ORDER BY locale,kind`;
  const totals =
    await connection.client`SELECT (SELECT count(*) FROM sessions)::integer AS anonymous_pockets,(SELECT count(*) FROM content WHERE owner_id IS NOT NULL)::integer AS user_posts,(SELECT count(*) FROM borrows)::integer AS interactions`;
  console.info(server);
  console.table(content);
  console.table(totals);
} finally {
  await connection.close();
}

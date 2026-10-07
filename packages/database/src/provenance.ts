import { sql, type SQL } from 'drizzle-orm';

// Persisted on each business row; exporting a table does not require audit history.
export function provenanceSql(table: string, alias: string): SQL {
  const tracked = [
    'public.content',
    'public.borrows',
    'public.receipts',
    'public.sessions',
    'public.reports',
    'public.site_controls',
  ];
  if (tracked.includes(table)) return sql`${sql.identifier(alias)}.provenance`;
  return sql`jsonb_build_object('origin','system','adminEdited',false,'editedAt',null)`;
}

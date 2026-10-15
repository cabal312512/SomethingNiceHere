import { sql, type SQL } from 'drizzle-orm';

// Persisted on each business row; exporting a table does not require audit history.
export function provenanceSql(table: string, alias: string): SQL {
  if (['public.journal_entries', 'public.daily_habitats'].includes(table))
    return sql`jsonb_build_object('origin','user','adminEdited',false,'editedAt',null)`;
  if (table === 'public.accounts')
    return sql`jsonb_build_object('origin',coalesce((select case when u.provenance->>'origin'='admin' then 'admin' else 'user' end from public.sessions u where u.id=${sql.identifier(alias)}.user_id),'user'),'adminEdited',false,'editedAt',null)`;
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

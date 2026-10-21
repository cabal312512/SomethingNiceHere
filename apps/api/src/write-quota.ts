/** Independent budgets keep private toys and background saves out of writing quotas. */
export function writeQuota(path: string, action?: unknown, method = 'POST') {
  if (path === '/api/relay/action' && action === 'presence')
    return { bucket: 'presence', allowance: 240 };
  if (path === '/api/canvas/ticket')
    return { bucket: 'canvas-ticket', allowance: 120 };
  if (path.startsWith('/api/journal/habitat/'))
    return action === 'sync'
      ? { bucket: 'habitat-save', allowance: 1800 }
      : { bucket: 'habitat-action', allowance: 150 };
  if (method === 'PUT' && /^\/api\/journal\/\d{4}-\d{2}-\d{2}$/.test(path))
    return { bucket: 'journal-save', allowance: 1800 };
  if (path === '/api/contributions')
    return { bucket: 'publish', allowance: 10 };
  return { bucket: 'interact', allowance: 150 };
}

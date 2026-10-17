export type Filters = {
  q: string;
  kind: string;
  status: string;
  target: string;
  risk: string;
  reported: string;
  sort: string;
  from: string;
  to: string;
  page: number;
};

export const defaults = (review = false): Filters => ({
  q: '',
  kind: '',
  status: review ? 'pending' : 'all',
  target: 'content',
  risk: 'all',
  reported: 'all',
  sort: review ? 'oldest' : 'newest',
  from: '',
  to: '',
  page: 1,
});

export function queryString(filters: Filters) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (!value) continue;
    if (key === 'from' || key === 'to')
      query.set(
        key,
        String(
          new Date(
            `${value}T${key === 'from' ? '00:00:00.000' : '23:59:59.999'}`,
          ).getTime(),
        ),
      );
    else query.set(key, String(value));
  }
  return query.toString();
}

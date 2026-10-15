import { DomainError } from '@snh/domain';
import type { JournalRepository } from '@snh/domain/journal';
import type { Store } from './memory';
export function memoryJournal(
  get: () => Store,
  persist: () => Promise<void>,
): JournalRepository {
  let queue: Promise<unknown> = Promise.resolve();
  const mutate = <T>(operation: () => T): Promise<T> => {
    const pending = queue
      .catch(() => {})
      .then(async () => {
        const before = structuredClone(get().journal ?? []);
        try {
          const result = operation();
          await persist();
          return structuredClone(result);
        } catch (error) {
          get().journal = before;
          throw error;
        }
      });
    queue = pending;
    return pending;
  };
  return {
    async count(accountId) {
      return (get().journal ?? []).filter((e) => e.accountId === accountId)
        .length;
    },
    async random(accountId, excludeId) {
      const all = (get().journal ?? []).filter(
          (e) => e.accountId === accountId,
        ),
        others = all.filter((e) => e.id !== excludeId),
        pool = others.length ? others : all;
      return structuredClone(
        pool[Math.floor(Math.random() * pool.length)] ?? null,
      );
    },
    async list(accountId, from, to) {
      return structuredClone(
        (get().journal ?? [])
          .filter(
            (e) => e.accountId === accountId && e.day >= from && e.day <= to,
          )
          .sort((a, b) => b.day.localeCompare(a.day)),
      );
    },
    save(accountId, day, input) {
      return mutate(() => {
        if (!get().accounts?.some((a) => a.id === accountId))
          throw new DomainError('ACCOUNT_REQUIRED', 403);
        const entries = (get().journal ??= []);
        const found = entries.find(
          (e) => e.accountId === accountId && e.day === day,
        );
        if ((found?.version ?? null) !== input.version)
          throw new DomainError('VERSION_CONFLICT', 409);
        const now = Date.now();
        if (found) {
          found.data = structuredClone(input.data);
          found.version++;
          found.updatedAt = now;
          return found;
        }
        const entry = {
          id: crypto.randomUUID(),
          accountId,
          day,
          data: structuredClone(input.data),
          version: 0,
          createdAt: now,
          updatedAt: now,
        };
        entries.push(entry);
        return entry;
      });
    },
    remove(accountId, day, version) {
      return mutate(() => {
        const entry = get().journal?.find(
          (e) => e.accountId === accountId && e.day === day,
        );
        if (!entry) throw new DomainError('NOT_FOUND', 404);
        if (entry.version !== version)
          throw new DomainError('VERSION_CONFLICT', 409);
        get().journal = get().journal!.filter((e) => e.id !== entry.id);
      });
    },
    async adminList(q) {
      const all = (get().journal ?? [])
        .filter(
          (e) =>
            (!q.accountId || e.accountId === q.accountId) &&
            (!q.q ||
              get()
                .accounts?.find((a) => a.id === e.accountId)
                ?.username.toLowerCase()
                .includes(q.q.toLowerCase())) &&
            (!q.from || e.day >= q.from) &&
            (!q.to || e.day <= q.to) &&
            (!q.mood || e.data.mood === q.mood),
        )
        .sort(
          (a, b) => b.day.localeCompare(a.day) || b.updatedAt - a.updatedAt,
        );
      return {
        items: structuredClone(
          all.slice((q.page - 1) * 30, q.page * 30).map((e) => ({
            ...e,
            username:
              get().accounts?.find((a) => a.id === e.accountId)?.username ??
              '—',
          })),
        ),
        total: all.length,
        page: q.page,
      };
    },
  };
}

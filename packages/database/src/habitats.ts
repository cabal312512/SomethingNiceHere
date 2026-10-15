import type { HabitatRepository } from '@snh/domain/journal';
import { DomainError } from '@snh/domain';
import { emptyHabitat } from '@snh/contracts/companions';
import type { Store } from './memory';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { and, eq } from 'drizzle-orm';
import { accounts, dailyHabitats } from './schema';
export function memoryHabitats(
  get: () => Store,
  persist: () => Promise<void>,
): HabitatRepository {
  let queue: Promise<unknown> = Promise.resolve();
  return {
    async read(accountId, day) {
      return structuredClone(
        get().habitats?.find(
          (e) => e.accountId === accountId && e.day === day,
        ) ?? null,
      );
    },
    atomic(accountId, day, version, change) {
      const operation = queue
        .catch(() => {})
        .then(async () => {
          const before = structuredClone(get().habitats ?? []);
          try {
            if (!get().accounts?.some((a) => a.id === accountId))
              throw new DomainError('ACCOUNT_REQUIRED', 403);
            const rows = (get().habitats ??= []),
              old = rows.find(
                (e) => e.accountId === accountId && e.day === day,
              );
            if ((old?.version ?? null) !== version)
              throw new DomainError('VERSION_CONFLICT', 409);
            const state = change(structuredClone(old?.state ?? emptyHabitat())),
              record = {
                id: old?.id ?? crypto.randomUUID(),
                accountId,
                day,
                state,
                version: (old?.version ?? -1) + 1,
                updatedAt: Date.now(),
              };
            get().habitats = [
              ...rows.filter((e) => e.id !== record.id),
              record,
            ];
            await persist();
            return structuredClone(record);
          } catch (error) {
            get().habitats = before;
            throw error;
          }
        });
      queue = operation;
      return operation;
    },
  };
}
export function postgresHabitats(db: PostgresJsDatabase): HabitatRepository {
  return {
    async read(accountId, day) {
      const [row] = await db
        .select()
        .from(dailyHabitats)
        .where(
          and(
            eq(dailyHabitats.accountId, accountId),
            eq(dailyHabitats.day, day),
          ),
        );
      return row ?? null;
    },
    atomic(accountId, day, version, change) {
      return db.transaction(async (tx) => {
        const [account] = await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(eq(accounts.id, accountId))
          .for('update');
        if (!account) throw new DomainError('ACCOUNT_REQUIRED', 403);
        const [old] = await tx
          .select()
          .from(dailyHabitats)
          .where(
            and(
              eq(dailyHabitats.accountId, accountId),
              eq(dailyHabitats.day, day),
            ),
          )
          .for('update');
        if ((old?.version ?? null) !== version)
          throw new DomainError('VERSION_CONFLICT', 409);
        const state = change(structuredClone(old?.state ?? emptyHabitat())),
          record = {
            id: old?.id ?? crypto.randomUUID(),
            accountId,
            day,
            state,
            version: (old?.version ?? -1) + 1,
            updatedAt: Date.now(),
          };
        if (old)
          await tx
            .update(dailyHabitats)
            .set(record)
            .where(eq(dailyHabitats.id, old.id));
        else await tx.insert(dailyHabitats).values(record);
        return record;
      });
    },
  };
}

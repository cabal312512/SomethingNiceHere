import type {
  JournalEntry,
  JournalSave,
  JournalAdminQuery,
  JournalAdminPage,
} from '@snh/contracts/journal';
export interface JournalRepository {
  count(accountId: string): Promise<number>;
  random(accountId: string, excludeId?: string): Promise<JournalEntry | null>;
  list(accountId: string, from: string, to: string): Promise<JournalEntry[]>;
  save(
    accountId: string,
    day: string,
    input: JournalSave,
  ): Promise<JournalEntry>;
  remove(accountId: string, day: string, version: number): Promise<void>;
  adminList(query: JournalAdminQuery): Promise<JournalAdminPage>;
}
export interface HabitatRepository {
  read(
    accountId: string,
    day: string,
  ): Promise<import('@snh/contracts/companions').HabitatRecord | null>;
  atomic(
    accountId: string,
    day: string,
    version: number | null,
    change: (
      state: import('@snh/contracts/companions').HabitatState,
    ) => import('@snh/contracts/companions').HabitatState,
  ): Promise<import('@snh/contracts/companions').HabitatRecord>;
}

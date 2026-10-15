import type {
  Account,
  AuthSession,
  AccountIdentity,
  PocketCounts,
} from '@snh/contracts/account';
export interface AccountRepository {
  adminCreate(account:Account):Promise<Account>;
  byUsername(username: string): Promise<Account | undefined>;
  byUser(userId: string): Promise<Account | undefined>;
  byId(id: string): Promise<Account | undefined>;
  session(tokenHash: string): Promise<AccountIdentity | undefined>;
  sessions(accountId: string): Promise<AuthSession[]>;
  counts(userId: string): Promise<PocketCounts>;
  register(
    guestId: string,
    account: Account,
    login: AuthSession,
    upgrade: boolean,
  ): Promise<Account>;
  login(accountId: string, version: number, login: AuthSession): Promise<void>;
  merge(
    accountId: string,
    version: number,
    guestId: string,
  ): Promise<PocketCounts>;
  email(accountId: string, email: string | null): Promise<void>;
  change(
    accountId: string,
    version: number,
    patch: { passwordHash?: string; recoveryHash?: string },
    login?: AuthSession,
  ): Promise<void>;
  revoke(accountId: string, id: string): Promise<void>;
  revokeOthers(accountId: string, keepId: string): Promise<void>;
  close(
    accountId: string,
    version: number,
    mode: 'keep' | 'erase',
    guestTokenHash: string,
  ): Promise<void>;
}

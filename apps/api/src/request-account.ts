import type { Context } from 'hono';
import { DomainError } from '@snh/domain/errors';
import type { ApiEnv } from './security';

export function requireAccount(context: Context<ApiEnv>) {
  const account = context.get('account');
  if (!account || !context.get('login'))
    throw new DomainError('ACCOUNT_REQUIRED', 403);
  return account;
}

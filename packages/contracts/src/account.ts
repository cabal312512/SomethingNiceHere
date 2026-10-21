import { z } from 'zod';
import type { Session, Origin, Status } from './index';

export const usernameSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.-]{2,23}$/)
  .transform((value) => value.toLowerCase());
export const userPasswordSchema = z.string().min(12).max(128);
export const captchaPurposeSchema = z.enum(['login', 'register', 'reset']);
export const captchaFields = {
  challenge: z.string().min(20).max(1500),
  captcha: z.string().trim().min(1).max(8),
};
export const accountLoginSchema = z
  .object({
    username: usernameSchema,
    password: z.string().min(1).max(128),
    ...captchaFields,
  })
  .strict();
export const accountRegisterSchema = z
  .object({
    username: usernameSchema,
    password: userPasswordSchema,
    merge: z.boolean().default(true),
    ...captchaFields,
  })
  .strict();
export const accountEmailSchema = z
  .object({ email: z.union([z.email().max(254), z.literal('')]) })
  .strict();
export const adminAccountCreateSchema = z
  .object({
    username: usernameSchema,
    password: userPasswordSchema,
    email: z.union([z.email().max(254), z.literal('')]).default(''),
  })
  .strict();
export const accountPasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    password: userPasswordSchema,
  })
  .strict();
export const accountProofSchema = z
  .object({ currentPassword: z.string().min(1).max(128) })
  .strict();
export const accountCloseSchema = accountProofSchema.extend({
  mode: z.enum(['keep', 'erase']),
});
export const accountResetSchema = z
  .object({
    username: usernameSchema,
    recoveryCode: z.string().regex(/^[a-fA-F0-9]{64}$/),
    password: userPasswordSchema,
    ...captchaFields,
  })
  .strict();
export type Account = {
  id: string;
  userId: string;
  username: string;
  email: string | null;
  passwordHash: string;
  recoveryHash: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  passwordChangedAt: number;
  recoveryUpdatedAt: number;
};
export type AccountView = Pick<
  Account,
  | 'id'
  | 'username'
  | 'email'
  | 'createdAt'
  | 'passwordChangedAt'
  | 'recoveryUpdatedAt'
> & { emailVerified: false };
export type AuthSession = {
  id: string;
  tokenHash: string;
  accountId: string;
  credentialVersion: number;
  device: string;
  createdAt: number;
  lastSeenAt: number;
  expiresAt: number;
};
export type AuthSessionView = Pick<
  AuthSession,
  'id' | 'device' | 'createdAt' | 'lastSeenAt' | 'expiresAt'
> & { current: boolean };
export type PocketCounts = {
  posts: number;
  interactions: number;
  receipts: number;
};
export type AccountContext = {
  account: AccountView | null;
  guest: PocketCounts;
  sessions: AuthSessionView[];
};
export type ReceiptRecord = {
  id: string;
  borrowId: string;
  body: string;
  status: Status;
  reviewFlags: string[];
  createdAt: number;
  version: number;
  originSnapshot?: Origin | null;
  provenance: import('./admin').RecordProvenance;
};
export type AccountIdentity = {
  account: Account;
  identity: Session;
  login: AuthSession;
};
export function accountView(account: Account): AccountView {
  const {
    id,
    username,
    email,
    createdAt,
    passwordChangedAt,
    recoveryUpdatedAt,
  } = account;
  return {
    id,
    username,
    email,
    createdAt,
    passwordChangedAt,
    recoveryUpdatedAt,
    emailVerified: false,
  };
}

import type { AdminActor } from '@snh/contracts/admin';

export type View =
  | 'overview'
  | 'review'
  | 'content'
  | 'trash'
  | 'reports'
  | 'controls'
  | 'features'
  | 'access'
  | 'audit'
  | 'database'
  | 'backup'
  | 'tags'
  | 'relay'
  | 'canvas'
  | 'journal';

export type Login = { actor: AdminActor; csrf: string; expiresAt: number };

import { z } from 'zod';
import { userPasswordSchema } from './account';

export const adminPasswordResetSchema = z
  .object({
    password: userPasswordSchema,
    revision: z.string().regex(/^\d{1,20}$/),
  })
  .strict();
export const databaseGeoSchema = z
  .object({
    country: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{2}$/)
      .transform((value) => value.toUpperCase())
      .optional(),
    region: z
      .string()
      .trim()
      .max(80)
      .refine((value) => !/[\p{Cc}\p{Cf}]/u.test(value))
      .optional(),
  })
  .strict();

export const databaseQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  q: z.string().trim().max(100).default(''),
  sort: z
    .enum(['newest', 'oldest', 'admin_updated', 'id_asc', 'id_desc', 'status'])
    .default('newest'),
});
export type RecordProvenance = {
  origin: 'seed' | 'admin' | 'user' | 'system' | 'unknown' | 'test';
  adminEdited: boolean;
  editedAt: number | null;
};
export const databaseMutationSchema = z
  .object({
    operation: z.enum(['insert', 'update', 'delete', 'restore']),
    key: z
      .record(z.string(), z.union([z.string().max(200), z.number()]))
      .default({}),
    revision: z
      .string()
      .regex(/^\d{1,20}$/)
      .optional(),
    values: z.record(z.string(), z.unknown()).default({}),
    reason: z.string().trim().max(300).default(''),
    deletionMode: z.enum(['keep', 'cascade']).default('keep'),
    impactToken: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .strict();
export type DatabaseQuery = z.infer<typeof databaseQuerySchema>;
export type DatabaseMutation = z.infer<typeof databaseMutationSchema>;
export type DatabaseImpact = {
  token: string;
  effects: {
    table: string;
    title: string;
    count: number;
    action: 'delete' | 'update' | 'recycle' | 'restore' | 'insert';
  }[];
  preserved: string[];
  messages: string[];
};
export type DatabaseColumn = {
  name: string;
  type: string;
  nullable: boolean;
  primary: boolean;
  description: string;
  editable: boolean;
  secret: boolean;
};
export type DatabaseTable = {
  id: string;
  schema: string;
  name: string;
  title: string;
  description: string;
  warning: string;
  columns: DatabaseColumn[];
  count: number;
  insert: boolean;
  update: boolean;
  delete: boolean;
};
export type DatabaseRelation = {
  from: string;
  to: string;
  columns: string[];
  references: string[];
  onDelete: string;
};
export type DatabaseCatalog = {
  available: boolean;
  updatedAt: number;
  tables: DatabaseTable[];
  relations: DatabaseRelation[];
};
export type DatabaseRow = {
  key: Record<string, string | number>;
  revision: string;
  values: Record<string, unknown>;
  provenance?: RecordProvenance;
  identity?: { kind: 'account' | 'anonymous'; username?: string };
};
export type DatabaseRows = {
  table: DatabaseTable;
  items: DatabaseRow[];
  total: number;
  page: number;
  limit: number;
};

import { z } from 'zod';
import type { ContentLocale } from './index';
import { captchaFields } from './account';
export * from './database-admin';
export * from './backup';
// Kept separate so the public web does not import administrator contracts.
const kinds = z.enum(['borrow', 'found', 'patch', 'letter']);
export const adminStatuses = [
  'pending',
  'published',
  'rejected',
  'hidden',
  'deleted',
] as const;
export const adminLoginSchema = z
  .object({
    username: z.string().trim().min(1).max(100),
    password: z.string().min(1).max(256),
    ...captchaFields,
  })
  .strict();
const moduleControl = z
  .object({ enabled: z.boolean(), submissions: z.boolean() })
  .strict();
export const siteConfigSchema = z
  .object({
    readOnly: z.boolean().default(false),
    submissions: z.boolean().default(true),
    registrationEnabled: z.boolean().default(true),
    journalEnabled: z.boolean().default(true),
    sameLanguagePercent: z.number().int().min(0).max(100).default(80),
    modules: z
      .object({
        borrow: moduleControl,
        found: moduleControl,
        patch: moduleControl,
        letter: moduleControl,
      })
      .strict()
      .default({
        borrow: { enabled: true, submissions: true },
        found: { enabled: true, submissions: true },
        patch: { enabled: true, submissions: true },
        letter: { enabled: true, submissions: true },
      }),
  })
  .strict();
export type SiteConfig = z.infer<typeof siteConfigSchema>;
export type SiteControls = { version: number; config: SiteConfig };
export const managedFeatureSchema = z.enum([
  'borrow',
  'found',
  'patch',
  'letter',
  'canvas',
  'relay',
  'journal',
  'registration',
]);
export type ManagedFeature = z.infer<typeof managedFeatureSchema>;
export type FeatureAvailability = Record<ManagedFeature, boolean>;
export const featureToggleSchema = z
  .object({
    enabled: z.boolean(),
    previous: z.boolean(),
  })
  .strict();
export const adminQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  target: z.enum(['content', 'receipt']).default('content'),
  status: z.enum([...adminStatuses, 'all']).default('all'),
  kind: kinds.optional(),
  q: z.string().trim().max(100).default(''),
  from: z.coerce.number().int().nonnegative().optional(),
  to: z.coerce.number().int().nonnegative().optional(),
  risk: z.enum(['all', 'flagged']).default('all'),
  reported: z.enum(['all', 'open', 'resolved']).default('all'),
  sort: z.enum(['newest', 'oldest', 'reports', 'risk']).default('newest'),
});
export type AdminQuery = z.infer<typeof adminQuerySchema>;
export const adminActionSchema = z.enum([
  'approve',
  'reject',
  'hide',
  'restore',
  'delete',
  'review',
]);
export type AdminAction = z.infer<typeof adminActionSchema>;
export const adminChangeSchema = z
  .object({
    target: z.enum(['content', 'receipt']),
    id: z.string().uuid(),
    version: z.number().int().nonnegative(),
  })
  .strict();
export const adminModerateSchema = z
  .object({
    items: z.array(adminChangeSchema).min(1).max(30),
    action: adminActionSchema,
    reason: z.string().trim().max(300).default(''),
  })
  .strict();
export const adminPurgeSchema = z
  .object({ items: z.array(adminChangeSchema).min(1).max(30) })
  .strict();
export const adminReportsSchema = z
  .object({
    id: z.string().uuid(),
    version: z.number().int().nonnegative(),
    action: z.enum(['ignore', 'hide', 'reject', 'restore', 'review']),
    reason: z.string().trim().max(300).default(''),
  })
  .strict();
export const adminControlsSchema = z
  .object({
    version: z.number().int().nonnegative(),
    config: siteConfigSchema,
    reason: z.string().trim().max(300).default(''),
  })
  .strict();
export type AdminChange = z.infer<typeof adminChangeSchema>;
export type AdminReportAction = z.infer<typeof adminReportsSchema>;
export type AdminActor = {
  id: string;
  username: string;
  role: 'owner' | 'moderator';
};
export type AdminSession = {
  tokenHash: string;
  actor: AdminActor;
  createdAt: number;
  expiresAt: number;
  credentialVersion: string;
};
export type AuditEntry = {
  id: string;
  actor: string;
  action: string;
  target: string;
  targetId: string | null;
  before: unknown;
  after: unknown;
  reason: string;
  createdAt: number;
};
export type AdminItem = {
  provenance?: import('./database-admin').RecordProvenance;
  id: string;
  target: 'content' | 'receipt';
  kind: z.infer<typeof kinds>;
  locale: ContentLocale;
  title: string;
  body: string;
  bug: string;
  status: (typeof adminStatuses)[number];
  version: number;
  createdAt: number;
  availableAt: number;
  ownerRef: string;
  authorUsername?: string;
  seed: boolean;
  flags: string[];
  reports: number;
  metadata: Record<string, unknown>;
};
export type AdminReport = {
  contentId: string;
  reporterRef: string;
  reporterUsername?: string;
  reason: string;
  createdAt: number;
  resolution: 'open' | 'resolved';
  resolvedAt: number | null;
  title: string;
  kind: z.infer<typeof kinds>;
  status: string;
  version: number;
};
export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};
export type AdminDetail = {
  item: AdminItem;
  reports: AdminReport[];
  history: AuditEntry[];
};
export type AdminOverview = {
  recentSubmissions: number;
  pending: number;
  approved: number;
  rejected: number;
  openReports: number;
  flagged: number;
  modules: { kind: string; total: number; pending: number }[];
  controls: SiteControls;
  recent: AuditEntry[];
};

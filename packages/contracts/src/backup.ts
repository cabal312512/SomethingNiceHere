import { z } from 'zod';

export const backupDocumentSchema = z
  .object({
    format: z.literal('snh-site-backup'),
    formatVersion: z.literal(1),
    createdAt: z.number().int().nonnegative().safe(),
    snapshot: z
      .object({
        storage: z.enum(['postgres', 'local']),
        schema: z.string().min(1).max(256),
        tables: z
          .array(
            z
              .object({
                name: z.string().min(1).max(128),
                rows: z.array(z.record(z.string(), z.unknown())),
              })
              .strict(),
          )
          .min(1)
          .max(64),
      })
      .strict(),
    checksum: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();

export const backupTokenSchema = z
  .object({ token: z.string().regex(/^[a-f0-9]{64}$/) })
  .strict();
export const backupRestoreSchema = backupTokenSchema.extend({
  confirm: z.literal(true),
});
export type BackupDocument = z.infer<typeof backupDocumentSchema>;

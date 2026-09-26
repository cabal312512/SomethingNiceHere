import { z } from 'zod';
const schema = z
  .object({
    APP_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    APP_ORIGIN: z
      .url()
      .default('http://127.0.0.1:4321')
      .transform((url) => new URL(url).origin),
    DATABASE_URL: z.string().min(1).optional(),
    SESSION_SECRET: z.string().min(32),
    ADMIN_TOKEN: z.string().min(32).optional(),
    ADMIN_USERNAME: z.string().min(1).max(100).optional(),
    ADMIN_PASSWORD_HASH: z
      .string()
      .max(300)
      .regex(
        /^\$argon2id\$v=19\$m=\d+,t=\d+,p=\d+\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/,
      )
      .optional(),
    ADMIN_ORIGIN: z
      .url()
      .transform((url) => new URL(url).origin)
      .optional(),
    PORT: z.coerce.number().int().min(1).max(65535).default(8787),
    HOST: z.string().default('127.0.0.1'),
    DATA_DIR: z.string().default('.data'),
    TRUST_PROXY: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
  })
  .superRefine((env, ctx) => {
    if (!!env.ADMIN_USERNAME !== !!env.ADMIN_PASSWORD_HASH)
      ctx.addIssue({
        code: 'custom',
        path: ['ADMIN_USERNAME'],
        message: 'Set both admin username and password hash',
      });
    if (env.APP_ENV === 'production') {
      if (!env.DATABASE_URL)
        ctx.addIssue({
          code: 'custom',
          path: ['DATABASE_URL'],
          message: 'Production requires PostgreSQL',
        });
      if (!env.APP_ORIGIN.startsWith('https://'))
        ctx.addIssue({
          code: 'custom',
          path: ['APP_ORIGIN'],
          message: 'Production requires HTTPS',
        });
      if (env.ADMIN_ORIGIN && !env.ADMIN_ORIGIN.startsWith('https://'))
        ctx.addIssue({
          code: 'custom',
          path: ['ADMIN_ORIGIN'],
          message: 'Admin requires HTTPS',
        });
    }
  });
export type AppConfig = z.infer<typeof schema>;
export const parseEnv = (env: Record<string, unknown>) => schema.parse(env);

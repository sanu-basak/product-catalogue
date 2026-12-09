import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const apiRoot = fileURLToPath(new URL('..', import.meta.url));

const bool = z
  .enum(['true', 'false'])
  .default('false')
  .transform((v) => v === 'true');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    /** Comma-separated list of origins allowed to call the API from a browser. */
    CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:8080'),
    /** Number of reverse proxies in front of the API (for client IPs / rate limiting). */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),

    PRODUCT_SOURCE: z.enum(['fakestore', 'fixture']).default('fakestore'),
    FAKESTORE_BASE_URL: z.string().url().default('https://fakestoreapi.com'),
    FAKESTORE_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
    PRODUCT_FIXTURE_PATH: z.string().default(`${apiRoot}fixtures/fakestore-products.json`),
    PRODUCT_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).default(300),
    MERCHANDISING_PATH: z.string().default(`${apiRoot}config/merchandising.json`),

    EMAIL_TRANSPORT: z.enum(['console', 'smtp']).default('console'),
    SALES_INBOX: z.string().email().default('sales@example.com'),
    EMAIL_FROM: z.string().default('Product Catalogue <no-reply@example.com>'),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: bool,
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),

    ENQUIRY_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(5),
  })
  .refine((env) => env.EMAIL_TRANSPORT !== 'smtp' || Boolean(env.SMTP_HOST), {
    message: 'SMTP_HOST is required when EMAIL_TRANSPORT=smtp',
    path: ['SMTP_HOST'],
  });

export type Config = z.infer<typeof envSchema>;

/** Parse and validate configuration once at startup; fail fast if invalid. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  // Treat empty strings (common in .env files) as "not set".
  const cleaned = Object.fromEntries(Object.entries(env).filter(([, v]) => v !== ''));
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid configuration:\n${issues}`);
  }
  return result.data;
}

import 'server-only';
import { z } from 'zod';

/**
 * Non-secret settings only. Real secrets come from AWS Secrets Manager (see secrets.ts).
 * ATRIUM_* names on purpose: standard AWS_* variables may already be set by other tools.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  ATRIUM_SECRET_ID: z.string().min(1),
  ATRIUM_AWS_REGION: z.string().min(1),
  /** Dev only: SSO profile from ~/.aws-personal/config. Unset in production. */
  ATRIUM_AWS_PROFILE: z.string().min(1).optional(),
  ATRIUM_AWS_CONFIG_FILE: z.string().min(1).optional(),
  ATRIUM_S3_BUCKET: z.string().min(1),
  /** Prod only: the IAM role the Vercel deployment assumes (Terraform output app_role_arn). */
  ATRIUM_AWS_ROLE_ARN: z.string().startsWith('arn:aws:iam::').optional(),
  /** Prod only: Vercel sends it with every cron call, so nobody else can start the jobs. */
  CRON_SECRET: z.string().min(32).optional(),
  /** Where secrets come from. 'env' exists only for CI tests against a throwaway database. */
  ATRIUM_SECRET_SOURCE: z.enum(['aws', 'env']).default('aws'),
  /** Public address of the app, for links in emails. No trailing slash. */
  ATRIUM_APP_URL: z.url().transform((url) => url.replace(/\/$/, '')),
  /** Where replies to Atrium's emails go: the sending address has no inbox. */
  ATRIUM_EMAIL_REPLY_TO: z.email().optional(),
  /** 'log' prints emails instead of sending them (CI, offline). */
  ATRIUM_EMAIL_TRANSPORT: z.enum(['ses', 'log']).default('ses'),
  /**
   * Prod only: which build this is. Jenkins' Production job sets them on the Vercel deployment
   * (scripts/release.sh); /api/health shows them and the smoke test checks them.
   */
  ATRIUM_VERSION: z.string().min(1).optional(),
  ATRIUM_COMMIT: z.string().min(1).optional(),
  ATRIUM_RELEASE_BUILD: z.string().min(1).optional(),
});

export const env = EnvSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  ATRIUM_SECRET_ID: process.env.ATRIUM_SECRET_ID,
  ATRIUM_AWS_REGION: process.env.ATRIUM_AWS_REGION,
  ATRIUM_AWS_PROFILE: process.env.ATRIUM_AWS_PROFILE,
  ATRIUM_AWS_CONFIG_FILE: process.env.ATRIUM_AWS_CONFIG_FILE,
  ATRIUM_S3_BUCKET: process.env.ATRIUM_S3_BUCKET,
  ATRIUM_AWS_ROLE_ARN: process.env.ATRIUM_AWS_ROLE_ARN,
  CRON_SECRET: process.env.CRON_SECRET,
  ATRIUM_SECRET_SOURCE: process.env.ATRIUM_SECRET_SOURCE,
  ATRIUM_APP_URL: process.env.ATRIUM_APP_URL,
  ATRIUM_EMAIL_REPLY_TO: process.env.ATRIUM_EMAIL_REPLY_TO,
  ATRIUM_EMAIL_TRANSPORT: process.env.ATRIUM_EMAIL_TRANSPORT,
  ATRIUM_VERSION: process.env.ATRIUM_VERSION || undefined,
  ATRIUM_COMMIT: process.env.ATRIUM_COMMIT || undefined,
  ATRIUM_RELEASE_BUILD: process.env.ATRIUM_RELEASE_BUILD || undefined,
});

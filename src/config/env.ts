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
  /** Where secrets come from. 'env' exists only for CI tests against a throwaway database. */
  ATRIUM_SECRET_SOURCE: z.enum(['aws', 'env']).default('aws'),
});

export const env = EnvSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  ATRIUM_SECRET_ID: process.env.ATRIUM_SECRET_ID,
  ATRIUM_AWS_REGION: process.env.ATRIUM_AWS_REGION,
  ATRIUM_AWS_PROFILE: process.env.ATRIUM_AWS_PROFILE,
  ATRIUM_AWS_CONFIG_FILE: process.env.ATRIUM_AWS_CONFIG_FILE,
  ATRIUM_S3_BUCKET: process.env.ATRIUM_S3_BUCKET,
  ATRIUM_SECRET_SOURCE: process.env.ATRIUM_SECRET_SOURCE,
});

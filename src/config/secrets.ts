import 'server-only';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { z } from 'zod';
import { awsClientConfig } from './aws';
import { env } from './env';

const PostgresUrl = z.string().regex(/^postgres(ql)?:\/\//);

const SecretsSchema = z.object({
  DATABASE_URL: PostgresUrl,
  APP_DATABASE_URL: PostgresUrl,
  /** Google sign-in. Optional: without them the app works, and "Continue with Google" says it's off. */
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
});
export type AppSecrets = z.infer<typeof SecretsSchema>;

let cached: Promise<AppSecrets> | undefined;

async function load(): Promise<AppSecrets> {
  if (env.ATRIUM_SECRET_SOURCE === 'env') {
    // Never in the app: a misconfigured server must not quietly fall back to plain env vars.
    if (env.NODE_ENV !== 'test')
      throw new Error('ATRIUM_SECRET_SOURCE=env is only allowed in tests');
    return SecretsSchema.parse({
      DATABASE_URL: process.env.DATABASE_URL,
      APP_DATABASE_URL: process.env.APP_DATABASE_URL,
      GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    });
  }

  try {
    const client = new SecretsManagerClient(awsClientConfig());
    const result = await client.send(new GetSecretValueCommand({ SecretId: env.ATRIUM_SECRET_ID }));
    if (!result.SecretString) throw new Error('secret has no string value');
    return SecretsSchema.parse(JSON.parse(result.SecretString));
  } catch (error) {
    const hint = env.ATRIUM_AWS_PROFILE ? ' In dev, run: aws-atrium sso login' : '';
    throw new Error(`Could not load secret "${env.ATRIUM_SECRET_ID}".${hint}`, { cause: error });
  }
}

/** Loads the secret once per server process; every caller shares the same promise. */
export function getSecrets(): Promise<AppSecrets> {
  cached ??= load().catch((error: unknown) => {
    cached = undefined; // let the next request retry, e.g. after you log in again
    throw error;
  });
  return cached;
}

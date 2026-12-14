import 'server-only';
import postgres from 'postgres';
import { getSecrets } from '@/config/secrets';

let pool: Promise<postgres.Sql> | undefined;

/** The app's connection pool (atrium_app role), created on first use. */
export function getDb(): Promise<postgres.Sql> {
  pool ??= getSecrets()
    .then((secrets) => postgres(secrets.APP_DATABASE_URL, { max: 5 }))
    .catch((error: unknown) => {
      pool = undefined; // retry on the next request, e.g. after `aws-atrium sso login`
      throw error;
    });
  return pool;
}

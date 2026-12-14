import 'server-only';
import postgres from 'postgres';

/** Our own SQLSTATE codes, raised by stored functions. */
export enum DbErrorCode {
  Unauthenticated = 'AT401',
  Forbidden = 'AT403',
  RuleViolation = 'AT422',
}

/** Returns our code if this is one of our raised errors, else null. */
export function dbError(error: unknown): { code: DbErrorCode; message: string } | null {
  if (!(error instanceof postgres.PostgresError)) return null;
  const known = Object.values(DbErrorCode).find((code) => code === error.code);
  return known ? { code: known, message: error.message } : null;
}

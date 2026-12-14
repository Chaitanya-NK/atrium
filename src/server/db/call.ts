import 'server-only';
import { z } from 'zod';
import { getDb } from './client';

/** Values we allow as stored-function arguments. */
export type FnArg = string | number | boolean | null | Date | string[];

const FUNCTION_NAME = /^[a-z][a-z0-9_]*$/;

/**
 * Calls a stored function and parses every returned row with the given schema.
 * Arguments are always sent as parameters ($1, $2 …), never pasted into the SQL.
 */
export async function callFn<TRow extends z.ZodType>(
  name: string,
  args: readonly FnArg[],
  rowSchema: TRow,
): Promise<z.infer<TRow>[]> {
  const db = await getDb();

  if (!FUNCTION_NAME.test(name)) throw new Error(`Invalid function name: ${name}`);
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ');
  const rows = await db.unsafe(`select * from ${name}(${placeholders})`, [...args]);
  return rows.map((row) => rowSchema.parse(row));
}

/** Calls a stored function that returns nothing (void). */
export async function execFn(name: string, args: readonly FnArg[]): Promise<void> {
  await callFn(name, args, z.unknown());
}

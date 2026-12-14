import postgres from 'postgres';
import { getSecrets } from '@/config/secrets';

const secrets = await getSecrets();

/** The app's real login: can only EXECUTE functions, can't touch tables. */
export const app = postgres(secrets.APP_DATABASE_URL, { max: 2, onnotice: () => {} });
/** The owner login: for looking up ids and arranging test situations. */
export const owner = postgres(secrets.DATABASE_URL, { max: 2, onnotice: () => {} });

export const closeAll = () => Promise.all([app.end(), owner.end()]);

class Rollback extends Error {}

/** Runs fn in a transaction and always rolls it back, so tests never change the seed. */
export async function inRollback<T>(
  sql: postgres.Sql,
  fn: (tx: postgres.TransactionSql) => Promise<T>,
): Promise<T> {
  let result!: T;
  try {
    await sql.begin(async (tx) => {
      result = await fn(tx);
      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
  return result;
}

export async function userIdOf(email: string): Promise<string> {
  const [row] = await owner<{ id: string }[]>`select id from users where email = ${email}`;
  if (!row) throw new Error(`Seed user missing: ${email}`);
  return row.id;
}

export async function employeeIdOf(code: string): Promise<string> {
  const [row] = await owner<{ id: string }[]>`select id from employees where emp_code = ${code}`;
  if (!row) throw new Error(`Seed employee missing: ${code}`);
  return row.id;
}

/** The demo company's people, by the role that matters in each test. */
export const PEOPLE = {
  admin: 'chaitanya.nk2002@gmail.com', // LUM031: employee + manager + admin
  hr: 'ananya.sharma@lumen.example', // LUM005: employee + manager + hr
  manager: 'arjun.rao@lumen.example', // LUM002: employee + manager
  employee: 'rahul.verma@lumen.example', // LUM014: employee only
} as const;

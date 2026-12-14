import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';
import { getSecrets } from '@/config/secrets';

const MIGRATIONS_DIR = path.join(process.cwd(), 'db', 'migrations');
const FUNCTIONS_DIR = path.join(process.cwd(), 'db', 'functions');

async function listSqlFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listSqlFiles(full);
      return Promise.resolve(entry.name.endsWith('.sql') ? [full] : []);
    }),
  );
  return nested.flat().sort();
}

async function main(): Promise<void> {
  const { DATABASE_URL } = await getSecrets();

  const sql = postgres(DATABASE_URL, { max: 1, onnotice: () => {} });

  try {
    // 1. Migrations: each file once, in order, each in its own transaction.
    await sql`
      create table if not exists schema_migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      )
    `;
    const rows = await sql<{ name: string }[]>`select name from schema_migrations`;
    const applied = new Set(rows.map((row) => row.name));

    const migrations = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort();
    for (const file of migrations) {
      if (applied.has(file)) continue;
      const body = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
      await sql.begin(async (tx) => {
        await tx.unsafe(body);
        await tx`insert into schema_migrations (name) values (${file})`;
      });
      console.log(`applied ${file}`);
    }

    // 2. Functions: every file, every run, all in one transaction.
    const functions = await listSqlFiles(FUNCTIONS_DIR);
    await sql.begin(async (tx) => {
      for (const file of functions) {
        await tx.unsafe(await readFile(file, 'utf8'));
      }
    });
    console.log(`loaded ${functions.length} function file(s)`);
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});

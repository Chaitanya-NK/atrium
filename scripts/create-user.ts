import postgres from 'postgres';
import { hashPassword } from '@/server/auth/password';

async function main(): Promise<void> {
  const [email, name, password] = process.argv.slice(2);
  if (!email || !name || !password) {
    throw new Error('Usage: npm run user:create -- <email> <name> <password>');
  }
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');

  const sql = postgres(url, { max: 1 });
  try {
    const passwordHash = await hashPassword(password);
    await sql`
      insert into users (email, name, status, password_hash)
      values (${email.toLowerCase()}, ${name}, 'active', ${passwordHash})
    `;
    console.log(`created ${email}`);
  } finally {
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});

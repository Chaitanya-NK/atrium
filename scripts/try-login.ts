import { loginWithPassword } from '@/server/auth/login';
import { validateSessionToken } from '@/server/auth/session';
import { getDb } from '@/server/db/client';

async function main(): Promise<void> {
  const [email, password] = process.argv.slice(2);
  if (!email || !password) throw new Error('Usage: npm run user:login -- <email> <password>');

  const result = await loginWithPassword(email, password, { ip: '127.0.0.1', userAgent: 'cli' });
  console.log('login:', result.ok ? 'ok' : result.reason);

  if (result.ok) {
    const session = await validateSessionToken(result.token);
    console.log('session:', session);
  }
  await (await getDb()).end();
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});

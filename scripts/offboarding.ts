import { getDb } from '@/server/db/client';
import { runOffboarding } from '@/server/jobs/offboarding';

/** npm run jobs:offboarding [-- --today=2027-01-01] */
async function main(): Promise<void> {
  const todayFlag = process.argv.find((arg) => arg.startsWith('--today='));
  const today = todayFlag?.split('=')[1];
  if (today !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(today)) {
    throw new Error('--today must be YYYY-MM-DD');
  }

  try {
    const left = await runOffboarding(today);
    if (left.length === 0) console.log('Nobody is due to leave.');
    else console.table(left);
  } finally {
    await (await getDb()).end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

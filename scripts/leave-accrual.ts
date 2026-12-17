import { getDb } from '@/server/db/client';
import { runLeaveAccrual } from '@/server/jobs/leave-accrual';

/** npm run jobs:leave-accrual [-- --today=2027-01-01] */
async function main(): Promise<void> {
  const todayFlag = process.argv.find((arg) => arg.startsWith('--today='));
  const today = todayFlag?.split('=')[1];
  if (today !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(today)) {
    throw new Error('--today must be YYYY-MM-DD');
  }

  try {
    const credits = await runLeaveAccrual(today);
    if (credits.length === 0) {
      console.log('Nothing to credit: everything due is already credited.');
    } else {
      const people = new Set(credits.map((c) => c.name)).size;
      console.log(`Credited ${credits.length} entries for ${people} people.`);
      console.table(credits.slice(0, 20));
      if (credits.length > 20) console.log(`…and ${credits.length - 20} more.`);
    }
  } finally {
    await (await getDb()).end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

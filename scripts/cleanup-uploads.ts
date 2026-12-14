import { getDb } from '@/server/db/client';
import { runUploadsCleanup } from '@/server/jobs/cleanup-uploads';

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  const ageFlag = process.argv.find((arg) => arg.startsWith('--orphan-min-age-hours='));
  const orphanMinAgeHours = ageFlag ? Number(ageFlag.split('=')[1]) : undefined;

  try {
    console.table(await runUploadsCleanup({ dryRun, orphanMinAgeHours }));
  } finally {
    await (await getDb()).end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});

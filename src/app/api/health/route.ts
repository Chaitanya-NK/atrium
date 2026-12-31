import { NextResponse } from 'next/server';
import { z } from 'zod';
import { env } from '@/config/env';
import { callFn } from '@/server/db/call';
import { connection } from 'next/server';

const HealthRowSchema = z.object({
  database_time: z.date(),
  postgres_version: z.string(),
});

/**
 * Which build is live, as Jenkins' Production job deploys it (scripts/release.sh sets these on
 * the deployment); its smoke test checks them. 'dev' for anything else.
 */
const release = () => ({
  version: env.ATRIUM_VERSION ?? 'dev',
  commit: env.ATRIUM_COMMIT ?? null,
  build: env.ATRIUM_RELEASE_BUILD ?? null,
});

export async function GET() {
  await connection();
  const [row] = await callFn('app_health', [], HealthRowSchema);
  return NextResponse.json({ status: 'ok', ...release(), database: row });
}

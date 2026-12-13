import { NextResponse } from 'next/server';
import { z } from 'zod';
import { callFn } from '@/server/db/call';

const HealthRowSchema = z.object({
  database_time: z.date(),
  postgres_version: z.string(),
});

export async function GET() {
  const [row] = await callFn('app_health', [], HealthRowSchema);
  return NextResponse.json({ status: 'ok', database: row });
}

import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';

/** Whether the user is on notice: their sidebar then shows "Before you go". */
export async function isLeaving(userId: string): Promise<boolean> {
  const [row] = await callFn('exit_is_leaving_user', [userId], z.object({ leaving: z.boolean() }));
  return row?.leaving ?? false;
}

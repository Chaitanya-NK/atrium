import 'server-only';
import { z } from 'zod';
import { callFn } from '@/server/db/call';

/**
 * Whether the user is on notice (their sidebar then shows "Before you go"), and whether their
 * exit interview is still to do (its badge).
 */
export async function leavingState(userId: string): Promise<{ leaving: boolean; todo: number }> {
  const [[leaving], [due]] = await Promise.all([
    callFn('exit_is_leaving_user', [userId], z.object({ leaving: z.boolean() })),
    callFn('exit_interview_due', [userId], z.object({ due: z.boolean() })),
  ]);
  return { leaving: leaving?.leaving ?? false, todo: due?.due ? 1 : 0 };
}

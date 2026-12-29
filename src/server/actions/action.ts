import 'server-only';
import type { z } from 'zod';
import { getSession } from '@/server/auth/get-session';
import type { Session } from '@/server/auth/session';
import { DbErrorCode, dbError } from '@/server/db/pg-errors';
import { flushAfterResponse } from '@/server/notifications/flush';
import type { ActionResult, CommonActionCode } from '@/shared/types/api.types';

interface ActionOptions<TInputSchema extends z.ZodType, TData, TRule extends string> {
  input: TInputSchema;
  /** Business-rule codes the stored function may raise (as AT422). */
  rules: readonly TRule[];
  run: (context: { session: Session; input: z.infer<TInputSchema> }) => Promise<TData>;
}

/** Session check, validation and database-error mapping for every server action. */
export function createAction<TInputSchema extends z.ZodType, TData, TRule extends string>(
  options: ActionOptions<TInputSchema, TData, TRule>,
) {
  return async (
    rawInput: z.input<TInputSchema>,
  ): Promise<ActionResult<TData, TRule | CommonActionCode>> => {
    const session = await getSession();
    if (!session) return { ok: false, code: 'unauthenticated' };

    const parsed = options.input.safeParse(rawInput);
    if (!parsed.success) return { ok: false, code: 'invalid_input' };

    try {
      const data = await options.run({ session, input: parsed.data });
      // A change may have queued notification emails: send them once the answer is out.
      await flushAfterResponse();
      return { ok: true, data };
    } catch (error) {
      const known = dbError(error);
      if (known?.code === DbErrorCode.Unauthenticated)
        return { ok: false, code: 'unauthenticated' };
      if (known?.code === DbErrorCode.Forbidden) return { ok: false, code: 'forbidden' };
      if (known?.code === DbErrorCode.RuleViolation) {
        const rule = options.rules.find((r) => r === known.message);
        if (rule) return { ok: false, code: rule };
      }
      console.error(error);
      return { ok: false, code: 'server_error' };
    }
  };
}

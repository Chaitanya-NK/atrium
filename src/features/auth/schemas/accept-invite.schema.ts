import { z } from 'zod';
import { createResetPasswordSchema, type ResetPasswordMessages } from './password-reset.schema';

/** Choosing a first password has the same rules and fields as choosing a new one. */
export function createAcceptInviteSchema(messages: ResetPasswordMessages) {
  return createResetPasswordSchema(messages);
}
export type AcceptInviteInput = z.infer<ReturnType<typeof createAcceptInviteSchema>>;

/** What the accept page shows about the invite. Dates are strings: it crosses to the browser. */
export const InviteSummarySchema = z.object({
  name: z.string(),
  email: z.email(),
  title: z.string(),
  department: z.string(),
  location: z.string(),
  managerName: z.string().nullable(),
  joinDate: z.iso.date(),
  inviterName: z.string().nullable(),
  expiresAt: z.iso.datetime(),
});
export type InviteSummary = z.infer<typeof InviteSummarySchema>;

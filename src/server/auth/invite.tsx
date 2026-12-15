import 'server-only';
import { z } from 'zod';
import { env } from '@/config/env';
import InviteEmail from '@/emails/invite-email';
import { callFn } from '@/server/db/call';
import { DbErrorCode, dbError } from '@/server/db/pg-errors';
import { sendEmail } from '@/server/email/send-email';
import { APP_TIME_ZONE } from '@/shared/constants/app.constants';
import { INVITE_TTL_DAYS } from '@/shared/constants/auth.constants';
import { ROUTES } from '@/shared/constants/routes';
import { formatDateOnlyLong, formatDateTimeLong } from '@/shared/utils/date.utils';
import { firstName } from '@/shared/utils/string.utils';
import { hashPassword } from './password';
import { createSession, type SessionMeta } from './session';
import { generateToken, hashToken } from './tokens';

/** What an invite says about the job. Same columns from hr_send_invite and auth_check_invite. */
const InviteDetailsRowSchema = z
  .object({
    name: z.string(),
    email: z.email(),
    title: z.string(),
    department: z.string(),
    location: z.string(),
    manager_name: z.string().nullable(),
    join_date: z.iso.date(),
    inviter_name: z.string().nullable(),
    expires_at: z.date(),
  })
  .transform((r) => ({
    name: r.name,
    email: r.email,
    title: r.title,
    department: r.department,
    location: r.location,
    managerName: r.manager_name,
    joinDate: r.join_date,
    inviterName: r.inviter_name,
    expiresAt: r.expires_at,
  }));
export type InviteDetails = z.output<typeof InviteDetailsRowSchema>;

const AcceptedRowSchema = z.object({ user_id: z.uuid() });

/** A fresh link: the token for the email and the hash for the database. */
export function newInviteToken(): { token: string; hash: string } {
  const token = generateToken();
  return { token, hash: hashToken(token) };
}

/** The details behind a link, or null when it's unknown, used or expired. */
export async function inviteDetailsByHash(hash: string): Promise<InviteDetails | null> {
  const [row] = await callFn('auth_check_invite', [hash], InviteDetailsRowSchema);
  return row ?? null;
}

/** For the accept page: is this link still usable, and what's it for? */
export function checkInvite(token: string): Promise<InviteDetails | null> {
  return inviteDetailsByHash(hashToken(token));
}

/** HR sends (or resends) the invite: a new link that switches off older ones. */
export async function sendInvite(
  actorId: string,
  employeeId: string,
): Promise<{ emailed: boolean }> {
  const { token, hash } = newInviteToken();
  const [details] = await callFn(
    'hr_send_invite',
    [actorId, employeeId, hash, INVITE_TTL_DAYS],
    InviteDetailsRowSchema,
  );
  if (!details) throw new Error('hr_send_invite returned no row');
  return { emailed: await emailInvite(details, token) };
}

/**
 * Emails the link. Returns false instead of throwing: the invite is saved either way, and HR can
 * send a new one from the Invited tab.
 */
export async function emailInvite(details: InviteDetails, token: string): Promise<boolean> {
  try {
    await sendEmail({
      to: details.email,
      subject: 'Set up your Atrium account',
      body: (
        <InviteEmail
          name={firstName(details.name)}
          email={details.email}
          inviterName={details.inviterName}
          title={details.title}
          team={`${details.department} · ${details.location}`}
          managerName={details.managerName}
          startDate={formatDateOnlyLong(details.joinDate)}
          inviteUrl={`${env.ATRIUM_APP_URL}${ROUTES.acceptInvite}?token=${token}`}
          expiresInDays={INVITE_TTL_DAYS}
          expiresAt={formatDateTimeLong(details.expiresAt, APP_TIME_ZONE)}
        />
      ),
    });
    return true;
  } catch (error) {
    console.error('Invite email failed', error);
    return false;
  }
}

export type AcceptInviteResult =
  { ok: true; token: string; expiresAt: Date } | { ok: false; code: 'invalid_token' };

/** The new joiner chose a password: the account is active and they're signed in. */
export async function acceptInviteWithPassword(
  token: string,
  password: string,
  meta: SessionMeta,
): Promise<AcceptInviteResult> {
  const passwordHash = await hashPassword(password);
  let userId: string;
  try {
    const [row] = await callFn(
      'auth_accept_invite',
      [hashToken(token), passwordHash],
      AcceptedRowSchema,
    );
    if (!row) throw new Error('auth_accept_invite returned no row');
    userId = row.user_id;
  } catch (error) {
    const known = dbError(error);
    if (known?.code === DbErrorCode.RuleViolation && known.message === 'invalid_token') {
      return { ok: false, code: 'invalid_token' };
    }
    throw error;
  }
  return { ok: true, ...(await createSession(userId, meta)) };
}

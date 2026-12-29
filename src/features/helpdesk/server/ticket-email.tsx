import 'server-only';
import { env } from '@/config/env';
import TicketEmail, { type TicketEmailKind } from '@/emails/ticket-email';
import { sendEmail } from '@/server/email/send-email';
import { ROUTES } from '@/shared/constants/routes';
import { firstName } from '@/shared/utils/string.utils';
import { TicketTeam } from '../enums/helpdesk.enums';
import type { NotifyList } from '../schemas/helpdesk.schema';

/** Plain English for emails; the app shows translated names. */
const TEAM_NAME: Record<TicketTeam, string> = {
  [TicketTeam.It]: 'IT',
  [TicketTeam.Hr]: 'HR',
  [TicketTeam.Finance]: 'Finance',
  [TicketTeam.Facilities]: 'Facilities',
};

const EXCERPT_MAX = 300;

interface TicketEmailInput {
  kind: TicketEmailKind;
  notify: NotifyList;
  ticketId: string;
  ticketRef: string;
  subject: string;
  author: string;
  team: TicketTeam;
  body: string;
}

/**
 * Emails everyone on the list. The change is already saved: a failed email is logged and
 * undoes nothing (the ticket page has it all).
 */
export async function sendTicketEmails(input: TicketEmailInput): Promise<void> {
  const team = TEAM_NAME[input.team];
  const excerpt =
    input.body.length > EXCERPT_MAX ? `${input.body.slice(0, EXCERPT_MAX).trimEnd()}…` : input.body;
  const subjectLine: Record<TicketEmailKind, string> = {
    new: `[${input.ticketRef}] ${input.author}: ${input.subject}`,
    reply: `[${input.ticketRef}] ${team} replied: ${input.subject}`,
    waiting: `[${input.ticketRef}] ${team} needs something from you`,
    resolved: `[${input.ticketRef}] Resolved: ${input.subject}`,
    requester_reply: `[${input.ticketRef}] ${input.author} replied: ${input.subject}`,
  };
  await Promise.all(
    input.notify.map(async (person) => {
      try {
        await sendEmail({
          kind: 'helpdesk',
          to: person.email,
          subject: subjectLine[input.kind],
          body: (
            <TicketEmail
              kind={input.kind}
              name={firstName(person.name)}
              email={person.email}
              ticketRef={input.ticketRef}
              subject={input.subject}
              author={input.author}
              team={team}
              excerpt={excerpt}
              ticketUrl={`${env.ATRIUM_APP_URL}${ROUTES.ticket(input.ticketId)}`}
            />
          ),
        });
      } catch (error) {
        console.error(`Ticket email to ${person.email} failed`, error);
      }
    }),
  );
}

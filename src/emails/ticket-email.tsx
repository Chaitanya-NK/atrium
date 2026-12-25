import { EmailLayout } from './_components/email-layout';
import { EmailButton, EmailEyebrow, EmailHeading, EmailText } from './_components/email-parts';
import { EMAIL_THEME } from './_components/email-theme';

export type TicketEmailKind = 'new' | 'reply' | 'waiting' | 'resolved' | 'requester_reply';

export interface TicketEmailProps {
  kind: TicketEmailKind;
  /** First name of the person it goes to. */
  name: string;
  email: string;
  /** IT-218 */
  ticketRef: string;
  subject: string;
  /** Who wrote: the person who raised it, or the team member who answered. */
  author: string;
  /** IT, HR, Finance or Facilities. */
  team: string;
  /** What they wrote, cut short. Empty for 'resolved' from the ticket page. */
  excerpt: string;
  ticketUrl: string;
}

const HEADINGS: Record<TicketEmailKind, (p: TicketEmailProps) => string> = {
  new: (p) => `${p.author} needs help from ${p.team}`,
  reply: (p) => `${p.author} replied on ${p.ticketRef}`,
  waiting: (p) => `${p.team} needs something from you`,
  resolved: (p) => `${p.ticketRef} is resolved`,
  requester_reply: (p) => `${p.author} replied on ${p.ticketRef}`,
};

/** Every helpdesk email: a new ticket for the team, and replies and resolutions either way. */
export default function TicketEmail(props: TicketEmailProps) {
  const { kind, name, email, ticketRef, subject, excerpt, ticketUrl } = props;
  const heading = HEADINGS[kind](props);
  const toTeam = kind === 'new' || kind === 'requester_reply';
  return (
    <EmailLayout
      preview={`${heading}: ${subject}`}
      tag="Helpdesk"
      reason={
        toTeam
          ? `You're getting this because ${email} answers ${props.team} tickets in Atrium.`
          : `You're getting this because ${email} raised ${ticketRef} in Atrium.`
      }
    >
      <EmailEyebrow>
        {ticketRef} · {props.team}
      </EmailEyebrow>
      <EmailHeading>{heading}</EmailHeading>
      <EmailText>
        Hi {name}, <span style={EMAIL_THEME.strong}>{subject}</span>
      </EmailText>
      {excerpt ? <EmailText>&ldquo;{excerpt}&rdquo;</EmailText> : null}
      {kind === 'resolved' ? (
        <EmailText>
          If it isn&apos;t sorted, reply on the ticket and it goes back to {props.team}.
        </EmailText>
      ) : null}
      <EmailButton href={ticketUrl}>Open the ticket</EmailButton>
    </EmailLayout>
  );
}

TicketEmail.PreviewProps = {
  kind: 'reply',
  name: 'Rahul',
  email: 'rahul.verma@lumen.example',
  ticketRef: 'IT-218',
  subject: 'Laptop fan very loud during builds',
  author: 'Sameer Khan',
  team: 'IT',
  excerpt: 'Looks like a hardware fault. Can you bring it to the IT desk on Monday?',
  ticketUrl: 'http://localhost:3000/help/00000000-0000-4000-8000-000000000000',
} satisfies TicketEmailProps;

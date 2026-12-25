import { EmailLayout } from './_components/email-layout';
import { EmailButton, EmailEyebrow, EmailHeading, EmailText } from './_components/email-parts';
import { EMAIL_THEME } from './_components/email-theme';

export interface TimesheetReminderEmailProps {
  /** First name, for the greeting. */
  name: string;
  email: string;
  /** Already formatted, e.g. "14 – 20 Dec". */
  week: string;
  /** Hours saved as a draft so far; 0 when nothing is saved. */
  draftHours: number;
  timesheetUrl: string;
}

/** Sent once, on the first weekday after a week ends, to anyone who hasn't submitted it. */
export default function TimesheetReminderEmail({
  name,
  email,
  week,
  draftHours,
  timesheetUrl,
}: TimesheetReminderEmailProps) {
  return (
    <EmailLayout
      preview={`Your timesheet for ${week} isn't submitted yet.`}
      tag="Timesheet"
      reason={`You're getting this because ${email} has a timesheet in Atrium.`}
    >
      <EmailEyebrow>Timesheet</EmailEyebrow>
      <EmailHeading>Last week&apos;s timesheet is waiting</EmailHeading>
      <EmailText>
        Hi {name}, your timesheet for <span style={EMAIL_THEME.strong}>{week}</span> hasn&apos;t
        been submitted yet.{' '}
        {draftHours > 0
          ? `You've saved ${draftHours}h as a draft: check it and submit it.`
          : 'Add your hours and submit it, so your manager can approve it.'}
      </EmailText>
      <EmailButton href={timesheetUrl}>Open my timesheet</EmailButton>
    </EmailLayout>
  );
}

TimesheetReminderEmail.PreviewProps = {
  name: 'Ishita',
  email: 'ishita.banerjee@lumen.example',
  week: '14 – 20 Dec',
  draftHours: 24,
  timesheetUrl: 'http://localhost:3000/timesheet?week=2026-12-14',
} satisfies TimesheetReminderEmailProps;

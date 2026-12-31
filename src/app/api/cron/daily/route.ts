import { timingSafeEqual } from 'node:crypto';
import { NextResponse, connection, type NextRequest } from 'next/server';
import { env } from '@/config/env';
import { runUploadsCleanup } from '@/server/jobs/cleanup-uploads';
import { runCloseResolvedTickets } from '@/server/jobs/helpdesk-close';
import { runLeaveAccrual } from '@/server/jobs/leave-accrual';
import { runExitLetterReminders, runExitLetters } from '@/server/jobs/exit-letters';
import { sendDueAnnouncements } from '@/server/announcements/send-due';
import { sendDueEvents } from '@/server/events/send-due';
import { runBookingRelease } from '@/server/booking/release';
import { runConcernsJob } from '@/server/concerns/run-job';
import { runKnowledgeReviews } from '@/server/knowledge/reviews';
import { runSurveys } from '@/server/surveys/run-job';
import { runNotificationEmails, runNotificationsPurge } from '@/server/jobs/notifications';
import { runOffboarding } from '@/server/jobs/offboarding';
import { runJoinerNudges, runOnboardingDigest } from '@/server/jobs/onboarding-emails';
import { runTimesheetReminders } from '@/server/jobs/timesheet-reminders';
import { HttpStatus } from '@/shared/enums/http-status.enum';

/**
 * The daily jobs, called once a day by Vercel Cron (vercel.json). Each job is safe to run again,
 * so a retry or a missed day does no harm. Offboarding goes first: people who leave today must
 * not get next month's leave. Letters go before it, on the morning of the last day.
 */
const JOBS = {
  exitLetters: () => runExitLetters(),
  offboarding: async () => (await runOffboarding()).length,
  leaveAccrual: async () => (await runLeaveAccrual()).length,
  cleanupUploads: runUploadsCleanup,
  timesheetReminders: () => runTimesheetReminders(),
  closeResolvedTickets: () => runCloseResolvedTickets(),
  onboardingDigest: () => runOnboardingDigest(),
  joinerNudges: () => runJoinerNudges(),
  exitLetterReminders: () => runExitLetterReminders(),
  announcements: () => sendDueAnnouncements(),
  events: () => sendDueEvents(),
  surveys: () => runSurveys(),
  knowledgeReviews: () => runKnowledgeReviews(),
  bookingRelease: () => runBookingRelease(),
  concerns: () => runConcernsJob(),
  // Last: whatever the jobs above queued.
  notificationEmails: () => runNotificationEmails(),
  notificationsPurge: () => runNotificationsPurge(),
} as const;

/** Vercel sends "Bearer <CRON_SECRET>". Constant-time compare, so the check leaks nothing. */
function isVercelCron(request: NextRequest): boolean {
  if (!env.CRON_SECRET) return false; // not configured: the jobs can't be started over HTTP at all
  const given = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: NextRequest) {
  await connection();
  if (!isVercelCron(request)) {
    return NextResponse.json({ ok: false }, { status: HttpStatus.Unauthorized });
  }

  const results: Record<string, unknown> = {};
  let failed = false;
  // One after another, and one failure doesn't stop the rest.
  for (const [name, run] of Object.entries(JOBS)) {
    try {
      results[name] = await run();
    } catch (error) {
      failed = true;
      results[name] = 'failed';
      console.error(`Daily job ${name} failed`, error);
    }
  }

  console.log('Daily jobs', JSON.stringify(results));
  return NextResponse.json(
    { ok: !failed, results },
    { status: failed ? HttpStatus.InternalServerError : HttpStatus.Ok },
  );
}

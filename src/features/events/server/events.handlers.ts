import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/config/env';
import { getSession } from '@/server/auth/get-session';
import { callFn } from '@/server/db/call';
import { createHandler } from '@/server/http/handler';
import { buildIcs } from '@/shared/utils/ics';
import { EVENT_MANAGE_ROLES } from '../constants/events.constants';
import { IcsRowSchema, IdParamsSchema, ListQuerySchema } from '../schemas/events.schema';
import { eventsRepository } from './events.repository';

export const listHandler = createHandler({
  query: ListQuerySchema,
  run: ({ session, query }) =>
    eventsRepository.list(
      session.userId,
      query.when ?? 'upcoming',
      EVENT_MANAGE_ROLES.some((role) => session.roles.includes(role)),
    ),
});

export const goingHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => eventsRepository.going(session.userId, params.id),
});

export const attendeesHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => eventsRepository.attendees(session.userId, params.id),
});

export const photoPostsHandler = createHandler({
  run: ({ session }) => eventsRepository.photoPosts(session.userId),
});

/** The event as a calendar file, for someone who may see it. */
export async function icsHandler(
  _request: NextRequest,
  context: { params: Promise<Record<string, string | string[]>> },
): Promise<NextResponse> {
  const session = await getSession();
  if (!session) return new NextResponse(null, { status: 401 });
  const parsed = IdParamsSchema.safeParse(await context.params);
  if (!parsed.success) return new NextResponse(null, { status: 404 });
  const [row] = await callFn('ev_ics', [session.userId, parsed.data.id], IcsRowSchema);
  if (!row) return new NextResponse(null, { status: 404 });
  const ics = buildIcs({
    uid: `${row.id}@atrium`,
    title: row.title,
    description: `${row.about}\n\n${env.ATRIUM_APP_URL}/events?id=${row.id}`.trim(),
    start: row.starts_at,
    end: row.ends_at,
    location: row.place,
    url: row.meeting_url,
    organiser: row.organiser,
    cancelled: row.cancelled,
    updated: row.updated_at,
  });
  return new NextResponse(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="event.ics"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

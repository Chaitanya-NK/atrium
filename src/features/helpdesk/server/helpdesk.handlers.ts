import 'server-only';
import { NextResponse } from 'next/server';
import { getSession } from '@/server/auth/get-session';
import { createHandler } from '@/server/http/handler';
import {
  QueueQuerySchema,
  ReportPeriodSchema,
  TicketParamsSchema,
} from '../schemas/helpdesk.schema';
import { helpdeskRepository } from './helpdesk.repository';

export const myTicketsHandler = createHandler({
  run: async ({ session }) => ({ tickets: await helpdeskRepository.mine(session.userId) }),
});

export const optionsHandler = createHandler({
  run: ({ session }) => helpdeskRepository.options(session.userId),
});

export const queueHandler = createHandler({
  query: QueueQuerySchema,
  run: async ({ session, query }) => {
    const options = await helpdeskRepository.options(session.userId);
    if (!options.agentTeams.includes(query.team)) return null;
    return helpdeskRepository.queue(session.userId, query.team);
  },
});

export const reportHandler = createHandler({
  query: ReportPeriodSchema,
  run: ({ session, query }) => helpdeskRepository.report(session.userId, query.days),
});

export const ticketHandler = createHandler({
  params: TicketParamsSchema,
  run: ({ session, params }) => helpdeskRepository.get(session.userId, params.id),
});

/** Sends the browser to a short-lived link for the file, or answers 404. */
export async function attachmentHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await getSession();
  const parsed = TicketParamsSchema.safeParse(await params);
  if (!session || !parsed.success) return new NextResponse(null, { status: 404 });
  const url = await helpdeskRepository.attachmentUrl(session.userId, parsed.data.id);
  if (!url) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(url, { status: 302 });
}

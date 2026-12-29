import 'server-only';
import { NextResponse } from 'next/server';
import { getSession } from '@/server/auth/get-session';
import { createHandler } from '@/server/http/handler';
import { IdParamsSchema } from '../schemas/policies.schema';
import { policiesRepository } from './policies.repository';

export const listHandler = createHandler({
  run: ({ session }) => policiesRepository.list(session.userId),
});

export const policyHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => policiesRepository.detail(session.userId, params.id),
});

export const manageHandler = createHandler({
  run: async ({ session }) => {
    const rows = await policiesRepository.adminList(session.userId);
    return rows ? { rows } : null;
  },
});

export const pendingHandler = createHandler({
  params: IdParamsSchema,
  run: async ({ session, params }) => {
    const people = await policiesRepository.pending(session.userId, params.id);
    return people ? { people } : null;
  },
});

/** Sends the browser to a short-lived link for a version's PDF, or answers 404. */
export async function fileHandler(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await getSession();
  const parsed = IdParamsSchema.safeParse(await params);
  if (!session || !parsed.success) return new NextResponse(null, { status: 404 });
  const download = new URL(request.url).searchParams.get('download') === '1';
  const url = await policiesRepository.fileUrl(session.userId, parsed.data.id, download);
  if (!url) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(url, { status: 302 });
}

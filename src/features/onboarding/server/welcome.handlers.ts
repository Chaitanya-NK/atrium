import 'server-only';
import { NextResponse } from 'next/server';
import { getSession } from '@/server/auth/get-session';
import { createHandler } from '@/server/http/handler';
import { JoinerParamsSchema } from '../schemas/welcome.schema';
import { onboardingRepository } from './onboarding.repository';
import { welcomeRepository } from './welcome.repository';

export const welcomeHandler = createHandler({
  run: ({ session }) => welcomeRepository.welcome(session.userId),
});

/** For HR's page: what the joiner sent. null (404) for anyone but HR. */
export const joinerHandler = createHandler({
  params: JoinerParamsSchema,
  run: async ({ session, params }) => {
    const viewer = await onboardingRepository.viewer(session.userId);
    if (!viewer.canManage) return null;
    return welcomeRepository.joiner(session.userId, params.id);
  },
});

/** The first-week plan, for the manager and HR (the joiner gets it with their welcome page). */
export const planHandler = createHandler({
  params: JoinerParamsSchema,
  run: async ({ session, params }) => {
    const plan = await welcomeRepository.plan(session.userId, params.id).catch(() => null);
    return plan?.canEdit ? plan : null;
  },
});

/** Sends the browser to a short-lived link for the file, or answers 404. */
export async function documentHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await getSession();
  const parsed = JoinerParamsSchema.safeParse(await params);
  if (!session || !parsed.success) return new NextResponse(null, { status: 404 });
  const url = await welcomeRepository.documentUrl(session.userId, parsed.data.id);
  if (!url) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(url, { status: 302 });
}

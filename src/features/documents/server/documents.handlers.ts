import 'server-only';
import { NextResponse } from 'next/server';
import { getSession } from '@/server/auth/get-session';
import { createHandler } from '@/server/http/handler';
import { PersonParamsSchema } from '../schemas/documents.schema';
import { documentsRepository } from './documents.repository';

export const myDocumentsHandler = createHandler({
  run: ({ session }) => documentsRepository.mine(session.userId),
});

export const personDocumentsHandler = createHandler({
  params: PersonParamsSchema,
  run: ({ session, params }) => documentsRepository.page(session.userId, params.id),
});

export const requiredTypesHandler = createHandler({
  run: async ({ session }) => ({ types: await documentsRepository.requiredTypes(session.userId) }),
});

/** Sends the browser to a short-lived link for the file, or answers 404. */
export async function documentFileHandler(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await getSession();
  const parsed = PersonParamsSchema.safeParse(await params);
  if (!session || !parsed.success) return new NextResponse(null, { status: 404 });
  const url = await documentsRepository.fileUrl(session.userId, parsed.data.id);
  if (!url) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(url, { status: 302 });
}

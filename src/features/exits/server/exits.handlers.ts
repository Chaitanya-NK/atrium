import 'server-only';
import { NextResponse } from 'next/server';
import { getSession } from '@/server/auth/get-session';
import { letterFileName, letterReference, renderLetterPdf } from '@/server/exits/letter-pdf';
import { createHandler } from '@/server/http/handler';
import { fillLetter, letterDate } from '@/shared/utils/letters';
import { LetterParamsSchema, PersonParamsSchema } from '../schemas/exits.schema';
import { InsightsQuerySchema } from '../schemas/interviews.schema';
import { exitsRepository } from './exits.repository';
import { interviewsRepository } from './interviews.repository';

export const personHandler = createHandler({
  params: PersonParamsSchema,
  run: ({ session, params }) => exitsRepository.person(session.userId, params.employeeId),
});

export const templatesHandler = createHandler({
  run: ({ session }) => exitsRepository.templates(session.userId),
});

export const mineHandler = createHandler({
  run: async ({ session }) => ({ exit: await exitsRepository.mine(session.userId) }),
});

/** HR: a letter as a PDF, exactly as it would go out now. ?download=1 saves it. */
export async function letterPdfHandler(
  request: Request,
  { params }: { params: Promise<{ employeeId: string; kind: string }> },
): Promise<Response> {
  const session = await getSession();
  const parsed = LetterParamsSchema.safeParse(await params);
  if (!session || !parsed.success) return new NextResponse(null, { status: 404 });
  const exit = await exitsRepository
    .person(session.userId, parsed.data.employeeId)
    .catch(() => null);
  const letter = exit?.letters.find((l) => l.kind === parsed.data.kind);
  if (!exit || !letter) return new NextResponse(null, { status: 404 });

  const filled = fillLetter(letter.heading, letter.body, exit.person);
  const pdf = await renderLetterPdf({
    letter: filled,
    letterhead: exit.letterhead,
    date: letterDate(exit.person.lastDay),
    reference: letterReference(exit.person.empCode, letter.kind),
    signatory: letter.signatory,
  });
  const download = new URL(request.url).searchParams.get('download') === '1';
  const name = letterFileName(exit.person.name, filled.heading);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${name}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

export const interviewMineHandler = createHandler({
  run: ({ session }) => interviewsRepository.mine(session.userId),
});

export const interviewForHandler = createHandler({
  params: PersonParamsSchema,
  run: ({ session, params }) => interviewsRepository.forPerson(session.userId, params.employeeId),
});

export const insightsHandler = createHandler({
  query: InsightsQuerySchema,
  run: ({ session, query }) => interviewsRepository.insights(session.userId, query.view === 'ceo'),
});

import 'server-only';
import { NextResponse } from 'next/server';
import { getSession } from '@/server/auth/get-session';
import { createHandler } from '@/server/http/handler';
import {
  FeedQuerySchema,
  IdParamsSchema,
  SearchQuerySchema,
  SpaceParamsSchema,
  SuggestQuerySchema,
} from '../schemas/knowledge.schema';
import { knowledgeRepository } from './knowledge.repository';

export const spacesHandler = createHandler({
  run: ({ session }) => knowledgeRepository.spaces(session.userId),
});

export const entriesHandler = createHandler({
  params: SpaceParamsSchema,
  run: ({ session, params }) => knowledgeRepository.entries(session.userId, params.space),
});

export const ownersHandler = createHandler({
  params: SpaceParamsSchema,
  run: ({ session, params }) => knowledgeRepository.owners(session.userId, params.space),
});

export const feedHandler = createHandler({
  query: FeedQuerySchema,
  run: ({ session, query }) => knowledgeRepository.feed(session.userId, query.which ?? 'popular'),
});

export const entryHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => knowledgeRepository.entry(session.userId, params.id),
});

export const editHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => knowledgeRepository.editEntry(session.userId, params.id),
});

export const versionsHandler = createHandler({
  params: IdParamsSchema,
  run: ({ session, params }) => knowledgeRepository.versions(session.userId, params.id),
});

export const policiesHandler = createHandler({
  run: ({ session }) => knowledgeRepository.policies(session.userId),
});

export const searchHandler = createHandler({
  query: SearchQuerySchema,
  run: ({ session, query }) => knowledgeRepository.search(session.userId, query.q),
});

export const suggestHandler = createHandler({
  query: SuggestQuerySchema,
  run: ({ session, query }) => knowledgeRepository.suggest(session.userId, query.team, query.text),
});

type RouteContext = { params: Promise<Record<string, string | string[]>> };

/** Sends the browser to a short-lived storage link, for someone who may see the file. */
function redirectTo(find: (userId: string, id: string) => Promise<string | null>) {
  return async (_request: Request, context: RouteContext): Promise<Response> => {
    const session = await getSession();
    const parsed = IdParamsSchema.safeParse(await context.params);
    if (!session || !parsed.success) return new NextResponse(null, { status: 404 });
    const url = await find(session.userId, parsed.data.id);
    if (!url) return new NextResponse(null, { status: 404 });
    return NextResponse.redirect(url, {
      status: 302,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  };
}

export const fileHandler = redirectTo((userId, id) => knowledgeRepository.fileUrl(userId, id));
export const imageHandler = redirectTo((userId, id) => knowledgeRepository.imageUrl(userId, id));

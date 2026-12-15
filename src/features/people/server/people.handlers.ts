import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { getSession } from '@/server/auth/get-session';
import { createHandler } from '@/server/http/handler';
import { HttpStatus } from '@/shared/enums/http-status.enum';
import { PHOTO_REDIRECT_MAX_AGE_SECONDS } from '../constants/people.constants';
import {
  DirectoryQuerySchema,
  EmployeeIdParamsSchema,
  ProfileMomentsQuerySchema,
  ProfileParamsSchema,
  SkillSearchQuerySchema,
} from '../schemas/people.schema';
import { peopleRepository } from './people.repository';

export const getDirectoryHandler = createHandler({
  query: DirectoryQuerySchema,
  run: ({ session, query }) => peopleRepository.listDirectory(session.userId, query),
});

export const getProfileHandler = createHandler({
  params: ProfileParamsSchema,
  run: ({ session, params }) => peopleRepository.getProfile(session.userId, params.id),
});

export const getOptionsHandler = createHandler({
  run: ({ session }) => peopleRepository.listOptions(session.userId),
});

export const getMyProfileHandler = createHandler({
  run: ({ session }) => peopleRepository.getMine(session.userId),
});

export const getProfileDetailsHandler = createHandler({
  params: EmployeeIdParamsSchema,
  run: ({ session, params }) => peopleRepository.getDetails(session.userId, params.id),
});

export const getProfileHistoryHandler = createHandler({
  params: EmployeeIdParamsSchema,
  run: ({ session, params }) => peopleRepository.listHistory(session.userId, params.id),
});

export const getProfileOverviewHandler = createHandler({
  params: EmployeeIdParamsSchema,
  run: ({ session, params }) => peopleRepository.getOverview(session.userId, params.id),
});

export const listProfileMomentsHandler = createHandler({
  params: EmployeeIdParamsSchema,
  query: ProfileMomentsQuerySchema,
  run: ({ session, params, query }) =>
    peopleRepository.listMoments(
      session.userId,
      params.id,
      query.before && query.beforeId ? { createdAt: query.before, id: query.beforeId } : null,
    ),
});

export const searchSkillsHandler = createHandler({
  query: SkillSearchQuerySchema,
  run: ({ session, query }) =>
    peopleRepository.searchSkills(session.userId, query.q?.trim() || null),
});

/**
 * GET /api/v1/people/:id/photo → 302 to a short-lived S3 link, or 404 (the avatar shows initials).
 * Not createHandler: an <img> needs a redirect or image bytes, never JSON.
 */
export async function getPhotoHandler(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await getSession();
  if (!session) return new NextResponse(null, { status: HttpStatus.Unauthorized });

  const params = EmployeeIdParamsSchema.safeParse(await context.params);
  if (!params.success) return new NextResponse(null, { status: HttpStatus.BadRequest });

  try {
    const url = await peopleRepository.getPhotoUrl(session.userId, params.data.id);
    if (!url) {
      return new NextResponse(null, {
        status: HttpStatus.NotFound,
        headers: { 'Cache-Control': `private, max-age=${PHOTO_REDIRECT_MAX_AGE_SECONDS}` },
      });
    }

    return NextResponse.redirect(url, {
      status: HttpStatus.Found,
      // private: only this browser may cache it (the link is signed). The ?v= in the URL
      // changes with every new photo, so a cached redirect never shows an old one.
      headers: { 'Cache-Control': `private, max-age=${PHOTO_REDIRECT_MAX_AGE_SECONDS}` },
    });
  } catch (error) {
    console.error(error);
    return new NextResponse(null, { status: HttpStatus.InternalServerError });
  }
}

import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/server/auth/get-session';
import type { Session } from '@/server/auth/session';
import { HttpStatus } from '@/shared/enums/http-status.enum';
import type { ApiResponse } from '@/shared/types/api.types';

const EmptySchema = z.object({});
type EmptySchemaType = typeof EmptySchema;

interface RouteContext {
  params: Promise<Record<string, string | string[]>>;
}

interface HandlerContext<TQuery, TParams> {
  session: Session;
  query: TQuery;
  params: TParams;
}

interface HandlerOptions<TQuerySchema extends z.ZodType, TParamsSchema extends z.ZodType, TData> {
  query?: TQuerySchema;
  params?: TParamsSchema;
  /** Return null when the thing asked for doesn't exist: the handler answers 404. */
  run: (
    context: HandlerContext<z.infer<TQuerySchema>, z.infer<TParamsSchema>>,
  ) => Promise<TData | null>;
}

const fail = (code: string, status: HttpStatus) =>
  NextResponse.json<ApiResponse<never>>({ ok: false, code }, { status });

/** Session check, input validation, not-found, error handling and the response shape, for every route. */
export function createHandler<
  TQuerySchema extends z.ZodType = EmptySchemaType,
  TParamsSchema extends z.ZodType = EmptySchemaType,
  TData = unknown,
>(options: HandlerOptions<TQuerySchema, TParamsSchema, TData>) {
  return async (request: NextRequest, context: RouteContext): Promise<NextResponse> => {
    const session = await getSession();
    if (!session) return fail('unauthenticated', HttpStatus.Unauthorized);

    const query = (options.query ?? EmptySchema).safeParse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    const params = (options.params ?? EmptySchema).safeParse((await context.params) ?? {});
    if (!query.success || !params.success) return fail('invalid_input', HttpStatus.BadRequest);

    try {
      const data = await options.run({
        session,
        // Safe: each value was parsed by that exact schema, or by EmptySchema when none was given.
        query: query.data as z.infer<TQuerySchema>,
        params: params.data as z.infer<TParamsSchema>,
      });
      if (data === null) return fail('not_found', HttpStatus.NotFound);
      return NextResponse.json<ApiResponse<TData>>({ ok: true, data });
    } catch (error) {
      console.error(error);
      return fail('server_error', HttpStatus.InternalServerError);
    }
  };
}

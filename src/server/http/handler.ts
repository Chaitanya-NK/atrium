import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import type { z } from 'zod';
import { getSession } from '@/server/auth/get-session';
import type { Session } from '@/server/auth/session';
import { HttpStatus } from '@/shared/enums/http-status.enum';
import type { ApiResponse } from '@/shared/types/api.types';

interface HandlerContext<TQuery> {
  session: Session;
  query: TQuery;
}

interface HandlerOptions<TQuerySchema extends z.ZodType, TData> {
  query: TQuerySchema;
  run: (context: HandlerContext<z.infer<TQuerySchema>>) => Promise<TData>;
}

const fail = (code: string, status: HttpStatus) =>
  NextResponse.json<ApiResponse<never>>({ ok: false, code }, { status });

/** Session check, input validation, error handling and the response shape: written once, used by every route. */
export function createHandler<TQuerySchema extends z.ZodType, TData>(
  options: HandlerOptions<TQuerySchema, TData>,
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const session = await getSession();
    if (!session) return fail('unauthenticated', HttpStatus.Unauthorized);

    const parsed = options.query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) return fail('invalid_input', HttpStatus.BadRequest);

    try {
      const data = await options.run({ session, query: parsed.data });
      return NextResponse.json<ApiResponse<TData>>({ ok: true, data });
    } catch (error) {
      console.error(error);
      return fail('server_error', HttpStatus.InternalServerError);
    }
  };
}

import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/server/auth/auth.constants';
import { ROUTES } from '@/shared/constants/routes';

export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE_NAME)) {
    return NextResponse.redirect(new URL(ROUTES.login, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!login|forgot-password|reset-password|accept-invite|api|_next|icon.svg).*)'],
};

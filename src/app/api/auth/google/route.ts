import { NextResponse, type NextRequest } from 'next/server';
import { setGoogleFlowCookies } from '@/server/auth/cookies';
import { startGoogleSignIn } from '@/server/auth/google';
import { GoogleLoginFailure } from '@/shared/enums/google-login-failure.enum';
import { ROUTES } from '@/shared/constants/routes';

/** "Continue with Google": remember state + verifier, then off to Google's account picker. */
export async function GET(request: NextRequest) {
  const start = await startGoogleSignIn();
  if (!start) {
    const login = new URL(ROUTES.login, request.url);
    login.searchParams.set('error', GoogleLoginFailure.Unavailable);
    return NextResponse.redirect(login);
  }
  await setGoogleFlowCookies(start.state, start.codeVerifier);
  return NextResponse.redirect(start.url);
}

import { NextResponse, type NextRequest } from 'next/server';
import { setSessionCookie, takeGoogleFlowCookies } from '@/server/auth/cookies';
import { finishGoogleSignIn } from '@/server/auth/google';
import { getRequestMeta } from '@/server/http/request-meta';
import { GoogleLoginFailure } from '@/shared/enums/google-login-failure.enum';
import { ROUTES } from '@/shared/constants/routes';

/** Google sends the browser back here with ?code=…&state=… (or ?error=… if they cancelled). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const saved = await takeGoogleFlowCookies();

  const backToLogin = (failure?: GoogleLoginFailure) => {
    const login = new URL(ROUTES.login, request.url);
    if (failure) login.searchParams.set('error', failure);
    return NextResponse.redirect(login);
  };

  // Cancelled at Google's account picker: not an error, just back to the sign-in page.
  if (params.get('error') === 'access_denied') return backToLogin();

  const code = params.get('code');
  const state = params.get('state');
  // The state must be the one we set: otherwise this callback isn't answering our request.
  if (!code || !state || !saved.state || !saved.codeVerifier || state !== saved.state) {
    return backToLogin(GoogleLoginFailure.Failed);
  }

  const result = await finishGoogleSignIn(code, saved.codeVerifier, await getRequestMeta());
  if (!result.ok) return backToLogin(result.reason);

  await setSessionCookie(result.token, result.expiresAt);
  return NextResponse.redirect(new URL(ROUTES.dashboard, request.url));
}

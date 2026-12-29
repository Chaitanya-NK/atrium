import { NextResponse, type NextRequest } from 'next/server';
import { setSessionCookie, takeGoogleFlowCookies } from '@/server/auth/cookies';
import { getSession } from '@/server/auth/get-session';
import { finishGoogleInvite, finishGoogleLink, finishGoogleSignIn } from '@/server/auth/google';
import { getRequestMeta } from '@/server/http/request-meta';
import { ROUTES } from '@/shared/constants/routes';
import { GoogleInviteFailure } from '@/shared/enums/google-invite-failure.enum';
import { GOOGLE_LINKED, GoogleLinkFailure } from '@/shared/enums/google-link-failure.enum';
import { GoogleLoginFailure } from '@/shared/enums/google-login-failure.enum';

/** Google sends the browser back here with ?code=…&state=… (or ?error=… if they cancelled). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const saved = await takeGoogleFlowCookies();
  if (saved.link) return finishLink(request, saved);
  const invite = saved.inviteToken;

  // Back where the round trip started: the sign-in page, or the invite being accepted.
  const back = (failure?: GoogleLoginFailure | GoogleInviteFailure) => {
    const url = new URL(invite ? ROUTES.acceptInvite : ROUTES.login, request.url);
    if (invite) url.searchParams.set('token', invite);
    if (failure) url.searchParams.set('error', failure);
    return NextResponse.redirect(url);
  };

  // Cancelled at Google's account picker: not an error, just back where they were.
  if (params.get('error') === 'access_denied') return back();

  const code = params.get('code');
  const state = params.get('state');
  // The state must be the one we set: otherwise this callback isn't answering our request.
  if (!code || !state || !saved.state || !saved.codeVerifier || state !== saved.state) {
    return back(invite ? GoogleInviteFailure.Failed : GoogleLoginFailure.Failed);
  }

  const meta = await getRequestMeta();
  const result = invite
    ? await finishGoogleInvite(code, saved.codeVerifier, invite, meta)
    : await finishGoogleSignIn(code, saved.codeVerifier, meta);
  // A dead invite needs no message: the invite page itself says the link doesn't work.
  if (!result.ok) return back(result.reason === 'invalid_token' ? undefined : result.reason);

  await setSessionCookie(result.token, result.expiresAt);
  return NextResponse.redirect(new URL(ROUTES.dashboard, request.url));
}

/** Linking from My settings: back to the Sign-in tab, saying how it went. */
async function finishLink(
  request: NextRequest,
  saved: { state: string | null; codeVerifier: string | null },
) {
  const params = request.nextUrl.searchParams;
  const back = (outcome?: string) => {
    const url = new URL(ROUTES.settings, request.url);
    url.searchParams.set('tab', 'sign-in');
    if (outcome) url.searchParams.set('google', outcome);
    return NextResponse.redirect(url);
  };
  const session = await getSession();
  if (!session) return NextResponse.redirect(new URL(ROUTES.login, request.url));
  if (params.get('error') === 'access_denied') return back();

  const code = params.get('code');
  const state = params.get('state');
  if (!code || !state || !saved.state || !saved.codeVerifier || state !== saved.state) {
    return back(GoogleLinkFailure.Failed);
  }
  const result = await finishGoogleLink(code, saved.codeVerifier, session.userId);
  return back(result.ok ? GOOGLE_LINKED : result.reason);
}

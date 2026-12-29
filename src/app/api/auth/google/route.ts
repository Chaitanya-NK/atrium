import { NextResponse, type NextRequest } from 'next/server';
import { setGoogleFlowCookies } from '@/server/auth/cookies';
import { getSession } from '@/server/auth/get-session';
import { startGoogleSignIn } from '@/server/auth/google';
import { LINK_TOKEN_PATTERN } from '@/shared/constants/auth.constants';
import { ROUTES } from '@/shared/constants/routes';
import { GoogleInviteFailure } from '@/shared/enums/google-invite-failure.enum';
import { GoogleLinkFailure } from '@/shared/enums/google-link-failure.enum';
import { GoogleLoginFailure } from '@/shared/enums/google-login-failure.enum';

/**
 * "Continue with Google": remember state + verifier, then off to Google's account picker.
 * From the accept-invite page it carries ?invite=<token>, and the round trip accepts that invite.
 * From My settings it carries ?link=1, and the round trip links Google to the signed-in account.
 */
export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get('link') === '1') return startLink(request);
  const invite = request.nextUrl.searchParams.get('invite');
  const inviteToken = invite && LINK_TOKEN_PATTERN.test(invite) ? invite : null;

  const start = await startGoogleSignIn();
  if (!start) {
    const back = new URL(inviteToken ? ROUTES.acceptInvite : ROUTES.login, request.url);
    if (inviteToken) back.searchParams.set('token', inviteToken);
    back.searchParams.set(
      'error',
      inviteToken ? GoogleInviteFailure.Unavailable : GoogleLoginFailure.Unavailable,
    );
    return NextResponse.redirect(back);
  }
  await setGoogleFlowCookies(start.state, start.codeVerifier, inviteToken);
  return NextResponse.redirect(start.url);
}

async function startLink(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.redirect(new URL(ROUTES.login, request.url));
  const start = await startGoogleSignIn();
  if (!start) {
    const back = new URL(ROUTES.settings, request.url);
    back.searchParams.set('tab', 'sign-in');
    back.searchParams.set('google', GoogleLinkFailure.Unavailable);
    return NextResponse.redirect(back);
  }
  await setGoogleFlowCookies(start.state, start.codeVerifier, null, true);
  return NextResponse.redirect(start.url);
}

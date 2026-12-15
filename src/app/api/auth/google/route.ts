import { NextResponse, type NextRequest } from 'next/server';
import { setGoogleFlowCookies } from '@/server/auth/cookies';
import { startGoogleSignIn } from '@/server/auth/google';
import { LINK_TOKEN_PATTERN } from '@/shared/constants/auth.constants';
import { ROUTES } from '@/shared/constants/routes';
import { GoogleInviteFailure } from '@/shared/enums/google-invite-failure.enum';
import { GoogleLoginFailure } from '@/shared/enums/google-login-failure.enum';

/**
 * "Continue with Google": remember state + verifier, then off to Google's account picker.
 * From the accept-invite page it carries ?invite=<token>, and the round trip accepts that invite.
 */
export async function GET(request: NextRequest) {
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

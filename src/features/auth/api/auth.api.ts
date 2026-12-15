import { acceptInviteAction } from '../server/accept-invite.actions';
import { loginAction, logoutAction } from '../server/auth.actions';
import { requestPasswordResetAction, resetPasswordAction } from '../server/password-reset.actions';

export const authApi = {
  login: loginAction,
  logout: logoutAction,
  requestPasswordReset: requestPasswordResetAction,
  resetPassword: resetPasswordAction,
  acceptInvite: acceptInviteAction,
};

import { loginAction, logoutAction } from '../server/auth.actions';

export const authApi = {
  login: loginAction,
  logout: logoutAction,
};

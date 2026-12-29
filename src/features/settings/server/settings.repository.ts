import 'server-only';
import { callFn, execFn } from '@/server/db/call';
import { describeUserAgent } from '@/shared/utils/user-agent.utils';
import {
  SessionRowSchema,
  SignInRowSchema,
  type SavePreferencesInput,
  type SignIn,
} from '../schemas/settings.schema';
import { z } from 'zod';

const PHONE = /iPhone|Android.*Mobile|Mobile Safari/;

export const settingsRepository = {
  savePreferences(actorId: string, input: SavePreferencesInput): Promise<void> {
    return execFn('my_settings_save', [actorId, input.theme, input.clock24h, input.weekStart]);
  },

  async signIn(actorId: string, sessionId: string): Promise<SignIn | null> {
    const [[me], sessions] = await Promise.all([
      callFn('my_sign_in', [actorId], SignInRowSchema),
      callFn('my_sessions', [actorId, sessionId], SessionRowSchema),
    ]);
    if (!me) return null;
    return {
      email: me.email,
      hasPassword: me.has_password,
      passwordChangedAt: me.password_changed_at,
      google: me.google,
      sessions: sessions.map((s) => ({
        key: s.key,
        device: describeUserAgent(s.user_agent),
        phone: PHONE.test(s.user_agent ?? ''),
        ip: s.ip,
        lastSeenAt: s.last_seen_at,
        current: s.current,
      })),
    };
  },

  setPassword(actorId: string, passwordHash: string, sessionId: string, signOut: boolean) {
    return callFn(
      'my_password_set',
      [actorId, passwordHash, sessionId, signOut],
      z.object({ name: z.string(), email: z.string() }),
    );
  },

  signOut(actorId: string, sessionId: string, key: string | null): Promise<void> {
    return execFn('my_sessions_sign_out', [actorId, sessionId, key]);
  },

  unlinkGoogle(actorId: string): Promise<void> {
    return execFn('my_google_unlink', [actorId]);
  },
};

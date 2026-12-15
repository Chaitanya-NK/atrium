import { afterAll, describe, expect, it } from 'vitest';
import { app, closeAll, inRollback, owner, PEOPLE } from './db.helpers';

afterAll(closeAll);

const TTL = 30;
const MAX_PER_HOUR = 3;

describe('password reset', () => {
  it('issues a link only for an active account, whatever the email casing', async () => {
    const rows = await inRollback(owner, async (tx) => ({
      known:
        await tx`select user_id from auth_request_password_reset(${' Arjun.Rao@Lumen.example '}, 't1', ${TTL}, ${MAX_PER_HOUR})`,
      unknown:
        await tx`select user_id from auth_request_password_reset('nobody@lumen.example', 't2', ${TTL}, ${MAX_PER_HOUR})`,
    }));
    expect(rows.known).toHaveLength(1);
    expect(rows.unknown).toHaveLength(0);
  });

  it('keeps only the newest link alive, and stops after the hourly limit', async () => {
    const result = await inRollback(owner, async (tx) => {
      for (const hash of ['a', 'b', 'c']) {
        await tx`select from auth_request_password_reset(${PEOPLE.manager}, ${hash}, ${TTL}, ${MAX_PER_HOUR})`;
      }
      return {
        fourth:
          await tx`select user_id from auth_request_password_reset(${PEOPLE.manager}, 'd', ${TTL}, ${MAX_PER_HOUR})`,
        oldLive: await tx`select email from auth_check_password_reset('a')`,
        newestLive: await tx`select email from auth_check_password_reset('c')`,
      };
    });
    expect(result.fourth).toHaveLength(0);
    expect(result.oldLive).toHaveLength(0);
    expect(result.newestLive).toEqual([{ email: PEOPLE.manager }]);
  });

  it('changes the password once, signs out everywhere and refuses the link again', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`select from auth_request_password_reset(${PEOPLE.manager}, 'reset-me', ${TTL}, ${MAX_PER_HOUR})`;
      await tx`
        insert into sessions (id, user_id, expires_at)
        select 'test-session', id, now() + interval '1 day' from users where email = ${PEOPLE.manager}`;
      await tx`select from auth_reset_password('reset-me', 'new-hash')`;
      const after = {
        hash: await tx`select password_hash from users where email = ${PEOPLE.manager}`,
        sessions: await tx`select id from sessions where id = 'test-session'`,
        // Only this person's rows: a real reset done earlier on this database mustn't count.
        audit: await tx`
          select a.action from audit_log a join users u on u.id = a.entity_id
          where a.action = 'auth.password_reset' and u.email = ${PEOPLE.manager}`,
      };
      // An error aborts the whole transaction; a savepoint keeps it to this one call.
      const again = await tx
        .savepoint((sp) => sp`select from auth_reset_password('reset-me', 'other')`)
        .then(
          () => 'accepted',
          (error: { message: string }) => error.message,
        );
      return { ...after, again };
    });
    expect(result.hash).toEqual([{ password_hash: 'new-hash' }]);
    expect(result.sessions).toHaveLength(0);
    expect(result.audit).toHaveLength(1);
    expect(result.again).toBe('invalid_token');
  });

  it('is callable by the app login, like every other function', async () => {
    await expect(
      app`select email from auth_check_password_reset('no-such-token')`,
    ).resolves.toHaveLength(0);
  });
});

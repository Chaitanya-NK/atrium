import { afterAll, describe, expect, it } from 'vitest';
import { app, closeAll, inRollback, owner, PEOPLE } from './db.helpers';

afterAll(closeAll);

describe('auth_google_login', () => {
  it('links on first sign-in by email, then recognises the Google id whatever the email', async () => {
    const result = await inRollback(owner, async (tx) => ({
      first:
        await tx`select linked, status from auth_google_login('sub-1', ${' Arjun.Rao@Lumen.example'})`,
      later: await tx`select linked, status from auth_google_login('sub-1', 'renamed@gmail.com')`,
      // Only this person's rows, whatever else this database has seen.
      audit: await tx`
        select a.action from audit_log a join users u on u.id = a.entity_id
        where a.action = 'auth.google_linked' and u.email = ${PEOPLE.manager}`,
    }));
    expect(result.first).toEqual([{ linked: true, status: 'active' }]);
    expect(result.later).toEqual([{ linked: false, status: 'active' }]);
    expect(result.audit).toHaveLength(1);
  });

  it('never creates accounts: an unknown person gets no row', async () => {
    const rows = await inRollback(
      owner,
      (tx) => tx`select user_id from auth_google_login('sub-stranger', 'stranger@gmail.com')`,
    );
    expect(rows).toHaveLength(0);
  });

  it('refuses a second Google account for someone already linked', async () => {
    const message = await inRollback(owner, async (tx) => {
      await tx`select from auth_google_login('sub-1', ${PEOPLE.manager})`;
      return tx
        .savepoint((sp) => sp`select from auth_google_login('sub-2', ${PEOPLE.manager})`)
        .then(
          () => 'accepted',
          (error: { message: string }) => error.message,
        );
    });
    expect(message).toBe('google_account_mismatch');
  });

  it("doesn't link a disabled account", async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`update users set status = 'disabled' where email = ${PEOPLE.employee}`;
      return {
        row: await tx`select linked, status from auth_google_login('sub-3', ${PEOPLE.employee})`,
        links:
          await tx`select provider_user_id from oauth_accounts where provider_user_id = 'sub-3'`,
      };
    });
    expect(result.row).toEqual([{ linked: false, status: 'disabled' }]);
    expect(result.links).toHaveLength(0);
  });

  it('is callable by the app login', async () => {
    await expect(
      app`select user_id from auth_google_login('sub-nobody', 'nobody@nowhere.example')`,
    ).resolves.toHaveLength(0);
  });
});

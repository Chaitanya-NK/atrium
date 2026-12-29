import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let rahulUser: string;
let arjunUser: string;

const ruleOf = async (
  tx: postgres.TransactionSql,
  work: (sp: postgres.TransactionSql) => Promise<unknown>,
) => {
  try {
    await tx.savepoint((sp) => work(sp));
    return 'ok';
  } catch (error) {
    return (error as { message: string }).message;
  }
};

const session = (tx: postgres.TransactionSql, id: string, user: string, ua: string) =>
  tx`insert into sessions (id, user_id, expires_at, user_agent, ip)
     values (${id}, ${user}, now() + interval '1 day', ${ua}, '10.0.0.7')`;

beforeAll(async () => {
  [rahulUser, arjunUser] = await Promise.all([userIdOf(PEOPLE.employee), userIdOf(PEOPLE.manager)]);
});

afterAll(closeAll);

describe('look and date settings', () => {
  it('has defaults, then keeps what was saved', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`delete from user_settings where user_id = ${rahulUser}`;
      const [before] = await tx`select * from my_settings_get(${rahulUser})`;
      await tx`select my_settings_save(${rahulUser}, 'light', true, 0::smallint)`;
      const [after] = await tx`select * from my_settings_get(${rahulUser})`;
      const bad = await ruleOf(
        tx,
        (sp) => sp`select my_settings_save(${rahulUser}, 'dark', false, 3::smallint)`,
      );
      return { before, after, bad };
    });
    expect(result.before).toEqual({ theme: 'dark', clock_24h: false, week_start: 1 });
    expect(result.after).toEqual({ theme: 'light', clock_24h: true, week_start: 0 });
    expect(result.bad).toBe('invalid_week_start');
  });
});

describe('sign-in', () => {
  it('changes the password, stamps when, and can sign out the other sessions', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`delete from sessions where user_id = ${rahulUser}`;
      await session(tx, 'a'.repeat(64), rahulUser, 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0');
      await session(
        tx,
        'b'.repeat(64),
        rahulUser,
        'Mozilla/5.0 (iPhone) Version/18.0 Safari/604.1',
      );
      await session(tx, 'c'.repeat(64), rahulUser, 'Mozilla/5.0 (Macintosh) Firefox/133.0');
      const list = await tx<{ key: string; current: boolean }[]>`
        select key, current from my_sessions(${rahulUser}, ${'a'.repeat(64)})`;
      await tx`select my_sessions_sign_out(${rahulUser}, ${'a'.repeat(64)}, ${'b'.repeat(16)})`;
      const afterOne = await tx`select key from my_sessions(${rahulUser}, ${'a'.repeat(64)})`;
      // Your own session can't be signed out from here.
      await tx`select my_sessions_sign_out(${rahulUser}, ${'a'.repeat(64)}, ${'a'.repeat(16)})`;
      const stillMine = await tx`select key from my_sessions(${rahulUser}, ${'a'.repeat(64)})`;
      await tx`select * from my_password_set(${rahulUser}, 'new-hash', ${'a'.repeat(64)}, true)`;
      const [me] = await tx`select * from my_sign_in(${rahulUser})`;
      const left = await tx`select id from sessions where user_id = ${rahulUser}`;
      return { list, afterOne, stillMine, me, left };
    });
    expect(result.list).toEqual([
      { key: 'a'.repeat(16), current: true },
      expect.objectContaining({ current: false }),
      expect.objectContaining({ current: false }),
    ]);
    expect(result.afterOne).toHaveLength(2);
    expect(result.stillMine).toHaveLength(2);
    expect(result.me).toMatchObject({ has_password: true, google: false });
    expect(result.me!.password_changed_at).toBeInstanceOf(Date);
    expect(result.left).toEqual([{ id: 'a'.repeat(64) }]);
  });

  it('links Google only for the work email, and unlinking keeps Google sign-in off', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`update users set password_hash = 'x' where id = ${rahulUser}`;
      const [rahul] = await tx<
        { email: string }[]
      >`select email from users where id = ${rahulUser}`;
      const wrong = await ruleOf(
        tx,
        (sp) => sp`select my_google_link(${rahulUser}, 'g-1', 'someone@gmail.com')`,
      );
      await tx`select my_google_link(${rahulUser}, 'g-1', ${rahul!.email})`;
      const taken = await ruleOf(tx, (sp) => sp`select my_google_link(${arjunUser}, 'g-1', 'x')`);
      const [linked] = await tx`select google from my_sign_in(${rahulUser})`;
      await tx`select my_google_unlink(${rahulUser})`;
      const [unlinked] = await tx`select google from my_sign_in(${rahulUser})`;
      const off = await ruleOf(
        tx,
        (sp) => sp`select * from auth_google_login('g-2', ${rahul!.email})`,
      );
      const told = await tx<{ type: string }[]>`
        select type from notifications where user_id = ${rahulUser} and type like 'security.google%'
        order by created_at`;
      await tx`update users set password_hash = null where id = ${rahulUser}`;
      await tx`select my_google_link(${rahulUser}, 'g-1', ${rahul!.email})`;
      const noPassword = await ruleOf(tx, (sp) => sp`select my_google_unlink(${rahulUser})`);
      return { wrong, taken, linked, unlinked, off, told, noPassword };
    });
    expect(result.wrong).toBe('google_email_mismatch');
    expect(result.taken).toBe('google_email_mismatch');
    expect(result.linked).toEqual({ google: true });
    expect(result.unlinked).toEqual({ google: false });
    expect(result.off).toBe('google_off');
    expect(result.told.map((r) => r.type)).toEqual([
      'security.google_linked',
      'security.google_unlinked',
    ]);
    expect(result.noPassword).toBe('needs_password');
  });
});

import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const TTL_DAYS = 7;
const FORBIDDEN = { code: 'AT403' };

let admin: string;
let hr: string;
let employee: string;
let design: string;
let bengaluru: string;
let kavya: string;

beforeAll(async () => {
  [admin, hr, employee, kavya] = await Promise.all([
    userIdOf(PEOPLE.admin),
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
    employeeIdOf('LUM003'),
  ]);
  const [ids] = await owner<{ design: string; bengaluru: string }[]>`
    select (select id from departments where name = 'Design') as design,
           (select id from locations where name = 'Bengaluru') as bengaluru`;
  design = ids!.design;
  bengaluru = ids!.bengaluru;
});

afterAll(closeAll);

interface NewPerson {
  actor?: string;
  email?: string;
  code?: string;
  manager?: string | null;
  roles?: string[];
  token?: string | null;
}

/** hr_create_employee with sensible defaults; a test changes only what it's about. */
const create = (tx: postgres.TransactionSql, p: NewPerson = {}) => tx`
  select employee_id, invite_expires_at from hr_create_employee(
    ${p.actor ?? hr}, ' Sanjay Kumar ', ${p.email ?? ' Sanjay.Test@Lumen.example '},
    'Product Designer', ${design}, ${bengaluru}, ${p.manager === undefined ? kavya : p.manager},
    '2027-01-05', ${p.code ?? 'tst901'}, ${p.roles ?? []}, ${p.token === undefined ? 'invite-1' : p.token},
    ${TTL_DAYS})`;

/** Runs one call in a savepoint and returns the rule it broke, so the test can carry on. */
const ruleOf = (tx: postgres.TransactionSql, call: (sp: postgres.TransactionSql) => unknown) =>
  tx
    .savepoint((sp) => call(sp) as Promise<unknown>)
    .then(
      () => 'accepted',
      (error: { message: string }) => error.message,
    );

describe('adding an employee', () => {
  it('creates an invited login, the job record and the invite, in one go', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [row] = await create(tx);
      return {
        row,
        user: await tx`select name, email, status, password_hash from users where email = 'sanjay.test@lumen.example'`,
        job: await tx`select emp_code, title, join_date::text from employees where id = ${row!.employee_id}`,
        roles: await tx`
          select r.key::text from user_roles ur join roles r on r.id = ur.role_id
          join users u on u.id = ur.user_id where u.email = 'sanjay.test@lumen.example'`,
        invite: await tx`select inviter_name, join_date from auth_check_invite('invite-1')`,
        listed: await tx`
          select emp_code from hr_list_employees(${hr}, 'invited', 'sanjay.test', null, null)`,
      };
    });
    expect(result.row!.invite_expires_at).toBeInstanceOf(Date);
    expect(result.user).toEqual([
      {
        name: 'Sanjay Kumar',
        email: 'sanjay.test@lumen.example',
        status: 'invited',
        password_hash: null,
      },
    ]);
    expect(result.job).toEqual([
      { emp_code: 'TST901', title: 'Product Designer', join_date: '2027-01-05' },
    ]);
    expect(result.roles).toEqual([{ key: 'employee' }]);
    expect(result.invite).toEqual([{ inviter_name: 'Ananya Sharma', join_date: '2027-01-05' }]);
    expect(result.listed).toEqual([{ emp_code: 'TST901' }]);
  });

  it('can wait with the invite: no link until HR sends one', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [row] = await create(tx, { token: null });
      return {
        row,
        tokens: await tx`
          select t.id from auth_tokens t join employees e on e.user_id = t.user_id
          where e.id = ${row!.employee_id}`,
      };
    });
    expect(result.row!.invite_expires_at).toBeNull();
    expect(result.tokens).toHaveLength(0);
  });

  it('refuses a taken email or ID, and a manager who has not joined', async () => {
    const rules = await inRollback(owner, async (tx) => {
      const [first] = await create(tx);
      return {
        email: await ruleOf(tx, (sp) => create(sp, { code: 'TST902', token: null })),
        code: await ruleOf(tx, (sp) =>
          create(sp, { email: 'other@lumen.example', code: 'TST901', token: null }),
        ),
        manager: await ruleOf(tx, (sp) =>
          create(sp, {
            email: 'other@lumen.example',
            code: 'TST902',
            manager: first!.employee_id,
            token: null,
          }),
        ),
      };
    });
    expect(rules).toEqual({
      email: 'email_taken',
      code: 'emp_code_taken',
      manager: 'manager_not_active',
    });
  });

  it('gives extra roles only when the person adding can assign roles', async () => {
    const result = await inRollback(owner, async (tx) => ({
      byHr: await ruleOf(tx, (sp) => create(sp, { roles: ['manager'], token: null })),
      byAdmin: await ruleOf(tx, (sp) =>
        create(sp, { actor: admin, roles: ['manager'], token: null }),
      ),
    }));
    expect(result).toEqual({ byHr: 'roles_not_allowed', byAdmin: 'accepted' });
  });

  it("is refused for someone who isn't HR or admin", async () => {
    await expect(inRollback(app, (tx) => create(tx, { actor: employee }))).rejects.toMatchObject(
      FORBIDDEN,
    );
    await expect(
      inRollback(app, (tx) => tx`select * from hr_count_employees(${employee})`),
    ).rejects.toMatchObject(FORBIDDEN);
  });
});

describe('invites', () => {
  it('only the newest link works after a resend', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [row] = await create(tx);
      await tx`select from hr_send_invite(${hr}, ${row!.employee_id}, 'invite-2', ${TTL_DAYS})`;
      return {
        old: await tx`select email from auth_check_invite('invite-1')`,
        latest: await tx`select email from auth_check_invite('invite-2')`,
      };
    });
    expect(result.old).toHaveLength(0);
    expect(result.latest).toEqual([{ email: 'sanjay.test@lumen.example' }]);
  });

  it('accepting with a password activates the account once, and resending is then refused', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [row] = await create(tx);
      await tx`select from auth_accept_invite('invite-1', 'argon-hash')`;
      return {
        user: await tx`select status, password_hash from users where email = 'sanjay.test@lumen.example'`,
        again: await ruleOf(tx, (sp) => sp`select from auth_accept_invite('invite-1', 'other')`),
        resend: await ruleOf(
          tx,
          (sp) =>
            sp`select from hr_send_invite(${hr}, ${row!.employee_id}, 'invite-3', ${TTL_DAYS})`,
        ),
        stage:
          await tx`select emp_code from hr_list_employees(${hr}, 'active', 'sanjay.test', null, null)`,
      };
    });
    expect(result.user).toEqual([{ status: 'active', password_hash: 'argon-hash' }]);
    expect(result.again).toBe('invalid_token');
    expect(result.resend).toBe('already_joined');
    expect(result.stage).toEqual([{ emp_code: 'TST901' }]);
  });

  it('accepting with Google needs the invited address and links that Google account', async () => {
    const result = await inRollback(owner, async (tx) => {
      await create(tx);
      const wrong = await ruleOf(
        tx,
        (sp) => sp`select from auth_accept_invite_google('invite-1', 'sub-x', 'someone@gmail.com')`,
      );
      await tx`select from auth_accept_invite_google('invite-1', 'sub-x', ${' Sanjay.Test@Lumen.example'})`;
      return {
        wrong,
        user: await tx`select status, password_hash from users where email = 'sanjay.test@lumen.example'`,
        link: await tx`
          select u.email from oauth_accounts o join users u on u.id = o.user_id
          where o.provider = 'google' and o.provider_user_id = 'sub-x'`,
      };
    });
    expect(result.wrong).toBe('google_email_mismatch');
    expect(result.user).toEqual([{ status: 'active', password_hash: null }]);
    expect(result.link).toEqual([{ email: 'sanjay.test@lumen.example' }]);
  });

  it("won't take a Google account that already signs someone else in", async () => {
    const rule = await inRollback(owner, async (tx) => {
      await create(tx);
      await tx`select from auth_google_login('sub-taken', ${PEOPLE.manager})`;
      return ruleOf(
        tx,
        (sp) =>
          sp`select from auth_accept_invite_google('invite-1', 'sub-taken', 'sanjay.test@lumen.example')`,
      );
    });
    expect(rule).toBe('google_account_taken');
  });

  it("can't be used by the app login to burn a link without accepting it", async () => {
    await expect(app`select auth_take_invite('no-such-token')`).rejects.toMatchObject({
      code: '42501',
    });
  });
});

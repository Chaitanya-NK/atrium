import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let rahulUser: string;
let arjunUser: string;
let hrUser: string;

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

type Row = { type: string; bold: string; needs: boolean; email_state: string; done: boolean };
const mine = (tx: postgres.TransactionSql, user: string, type: string) =>
  tx<Row[]>`select type, bold, needs_action as needs, email_state::text, done_at is not null as done
            from notifications where user_id = ${user} and type = ${type} order by created_at`;

beforeAll(async () => {
  [rahulUser, arjunUser, hrUser] = await Promise.all([
    userIdOf(PEOPLE.employee),
    userIdOf(PEOPLE.manager),
    userIdOf(PEOPLE.hr),
  ]);
});

afterAll(closeAll);

describe('leave notifications', () => {
  it('asks the approver, then tells the requester and clears the ask', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`delete from notifications`;
      const [rahulMgr] = await tx<{ user_id: string }[]>`
        select m.user_id from employees e join employees m on m.id = e.manager_id
        where e.user_id = ${rahulUser}`;
      const [type] = await tx<{ id: string }[]>`
        select id from leave_types where not is_paid order by name limit 1`;
      const [req] = await tx<{ request_id: string }[]>`
        select request_id from leave_apply(${rahulUser}, ${type!.id}, '2099-03-02', '2099-03-02', 'Family', '2099-02-20')`;
      const ask = await mine(tx, rahulMgr!.user_id, 'leave.requested');
      await tx`select leave_decide(${rahulMgr!.user_id}, ${req!.request_id}, false, 'Busy week')`;
      const askAfter = await mine(tx, rahulMgr!.user_id, 'leave.requested');
      const told = await mine(tx, rahulUser, 'leave.rejected');
      const [counts] = await tx<{ unread: number; needs: number }[]>`
        select * from notifications_counts(${rahulMgr!.user_id})`;
      return { ask, askAfter, told, counts };
    });
    expect(result.ask).toEqual([
      {
        type: 'leave.requested',
        bold: 'Rahul Verma',
        needs: true,
        email_state: 'pending',
        done: false,
      },
    ]);
    expect(result.askAfter[0]!.done).toBe(true);
    expect(result.told[0]).toMatchObject({ email_state: 'pending', needs: false });
    expect(result.counts).toEqual({ unread: 0, needs: 0 });
  });
});

describe('email choices', () => {
  it('follows each person’s choice, starts people-emails off, and never lets security go', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`delete from notifications`;
      const before = await tx<{ kind: string; email: boolean; locked: boolean }[]>`
        select kind::text, email, locked from notification_prefs_get(${rahulUser})`;
      await tx`select notification_prefs_save(${rahulUser}, 'request', false)`;
      const locked = await ruleOf(
        tx,
        (sp) => sp`select notification_prefs_save(${rahulUser}, 'security', false)`,
      );
      await tx`select notify(${rahulUser}, 'request', 'test.request', '', 'x', '', null, null, false, true)`;
      await tx`select notify(${rahulUser}, 'security', 'test.security', '', 'x', '', null, null, false, true)`;
      const states = await tx<{ type: string; email_state: string }[]>`
        select type, email_state::text from notifications where user_id = ${rahulUser} order by type`;
      const [byAddress] = await tx<{ allowed: boolean }[]>`
        select allowed from notifications_email_allowed(${PEOPLE.employee}, 'request')`;
      const [stranger] = await tx<{ allowed: boolean }[]>`
        select allowed from notifications_email_allowed('someone@gmail.com', 'request')`;
      return { before, locked, states, byAddress: byAddress!.allowed, stranger: stranger!.allowed };
    });
    expect(result.before.find((p) => p.kind === 'people')).toEqual({
      kind: 'people',
      email: false,
      locked: false,
    });
    expect(result.before.find((p) => p.kind === 'security')).toEqual({
      kind: 'security',
      email: true,
      locked: true,
    });
    expect(result.locked).toBe('locked');
    expect(result.states).toEqual([
      { type: 'test.request', email_state: 'none' },
      { type: 'test.security', email_state: 'pending' },
    ]);
    expect(result.byAddress).toBe(false);
    expect(result.stranger).toBe(true);
  });
});

describe('the bell', () => {
  it('lists, marks read, and won’t dismiss something still waiting', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`delete from notifications`;
      await tx`select notify(${arjunUser}, 'approval', 'test.ask', '', 'A', '', '/x', 'r1', true, false)`;
      await tx`select notify(${arjunUser}, 'people', 'test.fyi', '', 'B', '', '/y', null, false, false)`;
      const all = await tx<{ id: string; type: string; needs_action: boolean }[]>`
        select id, type, needs_action from notifications_list(${arjunUser}, 'all', null, 30, true)`;
      const needs =
        await tx`select id from notifications_list(${arjunUser}, 'needs', null, 30, true)`;
      await tx`select notifications_dismiss(${arjunUser}, ${all.map((r) => r.id)}::uuid[])`;
      const left = await tx<{ type: string }[]>`
        select type from notifications_list(${arjunUser}, 'all', null, 30, true)`;
      await tx`select notifications_mark_read(${arjunUser}, null)`;
      const [counts] = await tx<{ unread: number; needs: number }[]>`
        select * from notifications_counts(${arjunUser})`;
      const others = await tx`select id from notifications_list(${hrUser}, 'all', null, 30, true)`;
      return {
        order: all.map((r) => r.type),
        needs: needs.length,
        left: left.map((r) => r.type),
        counts,
        others: others.length,
      };
    });
    expect(result.order).toEqual(['test.ask', 'test.fyi']);
    expect(result.needs).toBe(1);
    expect(result.left).toEqual(['test.ask']);
    expect(result.counts).toEqual({ unread: 0, needs: 1 });
    expect(result.others).toBe(0);
  });

  it('hands waiting emails out once', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`delete from notifications`;
      await tx`select notify(${rahulUser}, 'approval', 'test.mail', '', 'A', '', '/x', null, false, true)`;
      const first = await tx<
        { email: string }[]
      >`select email from job_notification_emails_claim(10)`;
      const second = await tx`select * from job_notification_emails_claim(10)`;
      return { first: first.map((r) => r.email), second: second.length };
    });
    expect(result.first).toEqual([PEOPLE.employee]);
    expect(result.second).toBe(0);
  });
});

describe('sign-in', () => {
  it('flags a device the person hasn’t used, not their usual one', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`delete from notifications`;
      await tx`delete from sessions where user_id = ${rahulUser}`;
      const chrome = 'Mozilla/5.0 (Windows NT 10.0) AppleWebKit Chrome/131.0 Safari/537.36';
      const iphone =
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) AppleWebKit Version/18.0 Mobile Safari/604.1';
      await tx`select auth_create_session('s1', ${rahulUser}, now() + interval '1 day', '10.0.0.1', ${chrome})`;
      await tx`select auth_create_session('s2', ${rahulUser}, now() + interval '1 day', '10.0.0.1', ${chrome})`;
      await tx`select auth_create_session('s3', ${rahulUser}, now() + interval '1 day', '10.0.0.9', ${iphone})`;
      return tx<{ bold: string; email_state: string }[]>`
        select bold, email_state::text from notifications where user_id = ${rahulUser}`;
    });
    expect(result).toEqual([{ bold: 'Safari on iPhone', email_state: 'pending' }]);
  });
});

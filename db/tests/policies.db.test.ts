import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const TODAY = '2099-01-20';

let hrUser: string;
let rahulUser: string;
let ananya: string;
let rahul: string;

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

/** A PDF HR has just uploaded. */
const pdf = async (tx: postgres.TransactionSql, type = 'application/pdf') => {
  const [u] = await tx<{ id: string }[]>`
    insert into uploads (owner_id, storage_key, content_type)
    values (${ananya}, ${'policies/t-' + crypto.randomUUID() + '.pdf'}, ${type}) returning id`;
  return u!.id;
};

const create = async (tx: postgres.TransactionSql, title = 'Test policy', needsAck = true) => {
  const [row] = await tx<{ policy_id: string }[]>`
    select policy_id from policies_create(${hrUser}, ${title}, 'people', ${needsAck},
      ${await pdf(tx)}, 'test.pdf', 1000, null, ${TODAY})`;
  return row!.policy_id;
};

const publish = async (tx: postgres.TransactionSql, policyId: string, asksAgain: boolean) =>
  (
    await tx<{ version: number }[]>`
      select version from policies_publish_version(${hrUser}, ${policyId}, ${await pdf(tx)},
        'test-v2.pdf', 1000, 'What changed', ${asksAgain}, null, ${TODAY})`
  )[0]!.version;

const stateOf = async (tx: postgres.TransactionSql, actor: string, policyId: string) =>
  (
    await tx<{ state: string }[]>`select state from policies_list(${actor}) where id = ${policyId}`
  )[0]?.state;

const ack = (sp: postgres.TransactionSql, actor: string, policyId: string, version: number) =>
  sp`select policies_ack(${actor}, ${policyId}, ${version})`;

beforeAll(async () => {
  [hrUser, rahulUser, ananya, rahul] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
    employeeIdOf('LUM005'),
    employeeIdOf('LUM014'),
  ]);
});

afterAll(closeAll);

describe('confirming policies', () => {
  it('asks everyone to confirm, and again only when a new version says so', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await create(tx);
      const fresh = await stateOf(tx, rahulUser, id);
      await ack(tx, rahulUser, id, 1);
      const confirmed = await stateOf(tx, rahulUser, id);
      const typo = await publish(tx, id, false);
      const afterTypo = await stateOf(tx, rahulUser, id);
      const big = await publish(tx, id, true);
      const afterBig = await stateOf(tx, rahulUser, id);
      const stale = await ruleOf(tx, (sp) => ack(sp, rahulUser, id, 2));
      await ack(tx, rahulUser, id, 3);
      const versions = await tx<{ version: number; acked: boolean }[]>`
        select version, acked_at is not null as acked from policies_versions(${rahulUser}, ${id})`;
      return {
        fresh,
        confirmed,
        typo,
        afterTypo,
        big,
        afterBig,
        stale,
        versions,
        end: await stateOf(tx, rahulUser, id),
      };
    });
    expect(result).toMatchObject({
      fresh: 'due',
      confirmed: 'done',
      typo: 2,
      afterTypo: 'done',
      big: 3,
      afterBig: 'due',
      stale: 'version_changed',
      end: 'done',
    });
    expect(result.versions).toEqual([
      { version: 3, acked: true },
      { version: 2, acked: false },
      { version: 1, acked: true },
    ]);
  });

  it('counts who has confirmed for HR, lists who hasn’t, and reminds once a day', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await create(tx);
      await ack(tx, rahulUser, id, 1);
      const [row] = await tx<{ confirmed: number; total: number }[]>`
        select confirmed, total from policies_admin_list(${hrUser}) where id = ${id}`;
      const pending = await tx<{ person: { id: string } }[]>`
        select person from policies_pending_people(${hrUser}, ${id})`;
      const remind = (sp: postgres.TransactionSql, actor = hrUser) =>
        sp<
          { email: string }[]
        >`select email from policies_claim_reminder(${actor}, ${id}, ${TODAY})`;
      const sent = await remind(tx);
      return {
        row,
        pendingHasRahul: pending.some((p) => p.person.id === rahul),
        pendingCount: pending.length,
        sentToRahul: sent.some((s) => s.email === 'rahul.verma@lumen.example'),
        sent: sent.length,
        again: await ruleOf(tx, (sp) => remind(sp)),
        byRahul: await ruleOf(tx, (sp) => remind(sp, rahulUser)),
        listByRahul: await ruleOf(tx, (sp) => sp`select * from policies_admin_list(${rahulUser})`),
      };
    });
    expect(result.row!.confirmed).toBe(1);
    expect(result.row!.total).toBe(result.pendingCount + 1);
    expect(result.pendingHasRahul).toBe(false);
    expect(result.sentToRahul).toBe(false);
    expect(result.sent).toBeGreaterThan(0);
    expect(result.again).toBe('already_reminded');
    expect(result.byRahul).toBe('Not allowed: policies.manage');
    expect(result.listByRahul).toBe('Not allowed: policies.manage');
  });

  it('keeps reference policies and retired ones out of what people must confirm', async () => {
    const result = await inRollback(owner, async (tx) => {
      const reference = await create(tx, 'Reference only', false);
      const retired = await create(tx, 'Old rule');
      await tx`select policies_set_retired(${hrUser}, ${retired}, true)`;
      return {
        reference: await stateOf(tx, rahulUser, reference),
        retiredForRahul: await stateOf(tx, rahulUser, retired),
        retiredForHr: await stateOf(tx, hrUser, retired),
        ackReference: await ruleOf(tx, (sp) => ack(sp, rahulUser, reference, 1)),
      };
    });
    expect(result).toEqual({
      reference: 'reference',
      retiredForRahul: undefined,
      retiredForHr: 'reference',
      ackReference: 'nothing_to_confirm',
    });
  });

  it('lets only HR publish, a PDF only, under a name not taken', async () => {
    const result = await inRollback(owner, async (tx) => {
      const make = async (
        sp: postgres.TransactionSql,
        actor: string,
        title: string,
        type?: string,
      ) =>
        sp`select policy_id from policies_create(${actor}, ${title}, 'it', true, ${await pdf(sp, type)},
             'x.pdf', 1000, null, ${TODAY})`;
      await create(tx, 'Taken');
      return [
        await ruleOf(tx, (sp) => make(sp, rahulUser, 'Mine')),
        await ruleOf(tx, (sp) => make(sp, hrUser, 'taken')),
        await ruleOf(tx, (sp) => make(sp, hrUser, 'Image', 'image/png')),
      ];
    });
    expect(result).toEqual(['Not allowed: policies.manage', 'title_taken', 'invalid_upload']);
  });
});

describe('joiners', () => {
  it('ticks the policies to-do once everything is confirmed, and unticks it for a new one', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [ids] = await tx<{ engineering: string; hyderabad: string; neha: string }[]>`
        select (select id from departments where name = 'Engineering') as engineering,
               (select id from locations where name = 'Hyderabad') as hyderabad,
               (select id from employees where emp_code = 'LUM009') as neha`;
      await tx`select hr_create_employee(${hrUser}, 'Tara Test', 'tara.test@lumen.example', 'Engineer',
                 ${ids!.engineering}, ${ids!.hyderabad}, ${ids!.neha}, '2099-02-02', 'TST980', '{}', null, 7)`;
      const [user] = await tx<{ id: string }[]>`
        update users set status = 'active' where email = 'tara.test@lumen.example' returning id`;
      const todo = async () =>
        (
          await tx<{ done: boolean }[]>`
            select t.done_at is not null as done from onboarding_tasks t
            join onboardings o on o.id = t.onboarding_id
            join employees e on e.id = o.employee_id
            where e.user_id = ${user!.id} and t.link = 'policies'`
        ).map((r) => r.done);
      const due = await tx<{ id: string; version: number }[]>`
        select id, version from policies_list(${user!.id}) where state = 'due'`;
      for (const p of due) await ack(tx, user!.id, p.id, p.version);
      const allDone = await todo();
      await create(tx, 'Brand new rule');
      return { allDone, afterNew: await todo() };
    });
    expect(result.allDone).toEqual([true]);
    expect(result.afterNew).toEqual([false]);
  });
});

describe('the viewer', () => {
  it('tells HR apart from everyone else', async () => {
    const rows = await inRollback(owner, async (tx) =>
      Promise.all(
        [hrUser, rahulUser].map(
          async (u) =>
            (await tx<{ can_manage: boolean }[]>`select can_manage from policies_viewer(${u})`)[0]!
              .can_manage,
        ),
      ),
    );
    expect(rows).toEqual([true, false]);
  });
});

import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

/** A Monday far ahead, so "still to join" holds whenever the tests run. */
const START = '2099-02-02';
const FRIDAY_BEFORE = '2099-01-30';
const SATURDAY_BEFORE = '2099-01-31';

let hrUser: string;
let nehaUser: string;
let rahulUser: string;
let neha: string;
let karthik: string;
let ananya: string;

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

/** HR adds an engineer joining on START (or another day) who has accepted the invite. */
const addJoiner = async (tx: postgres.TransactionSql, start = START) => {
  const [ids] = await tx<{ engineering: string; hyderabad: string }[]>`
    select (select id from departments where name = 'Engineering') as engineering,
           (select id from locations where name = 'Hyderabad') as hyderabad`;
  const [row] = await tx<{ employee_id: string }[]>`
    select employee_id from hr_create_employee(
      ${hrUser}, 'Tara Test', 'tara.test@lumen.example', 'Engineer', ${ids!.engineering},
      ${ids!.hyderabad}, ${neha}, ${start}, 'TST970', '{}', null, 7)`;
  const [user] = await tx<{ id: string }[]>`
    update users set status = 'active' where email = 'tara.test@lumen.example' returning id`;
  const [onb] = await tx<{ id: string }[]>`
    select id from onboardings where employee_id = ${row!.employee_id}`;
  return { employeeId: row!.employee_id, userId: user!.id, onboardingId: onb!.id };
};

/** Only the test's own joiner: other checklists in the database don't reach year 2099. */
const digest = (tx: postgres.TransactionSql, today: string) =>
  tx<{ recipient_id: string; items: { title: string; late: boolean; joiner: string }[] }[]>`
    select recipient_id, items from job_claim_onboarding_digest(${today})`;

beforeAll(async () => {
  [hrUser, nehaUser, rahulUser, neha, karthik, ananya] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf('neha.gupta@lumen.example'),
    userIdOf(PEOPLE.employee),
    employeeIdOf('LUM009'),
    employeeIdOf('LUM012'),
    employeeIdOf('LUM005'),
  ]);
});

afterAll(closeAll);

describe('first-week plan', () => {
  it('covers the first five working days, from the first weekday on or after the start', async () => {
    const days = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx, '2099-01-31');
      return tx<{ day: number; on_date: string }[]>`
        select day, on_date::text from onboarding_plan(${hrUser}, ${j.onboardingId})`;
    });
    expect(days.map((d) => d.on_date)).toEqual([
      '2099-02-02',
      '2099-02-03',
      '2099-02-04',
      '2099-02-05',
      '2099-02-06',
    ]);
  });

  it('lets the manager and HR write it, the joiner read it, and ticks the task', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      const save = (sp: postgres.TransactionSql, actor: string, days: unknown[]) =>
        sp`select onboarding_save_plan(${actor}, ${j.onboardingId}, ${sp.json(days as never)})`;
      const planDone = async () =>
        (
          await tx<{ done: boolean }[]>`
            select done_at is not null as done from onboarding_tasks
            where onboarding_id = ${j.onboardingId} and link = 'plan'`
        ).map((r) => r.done);
      const rules = [
        await ruleOf(tx, (sp) => save(sp, j.userId, [{ day: 1, title: 'Hi', details: '' }])),
        await ruleOf(tx, (sp) => save(sp, rahulUser, [{ day: 1, title: 'Hi', details: '' }])),
        await ruleOf(tx, (sp) => save(sp, nehaUser, [{ day: 2, title: ' ', details: 'Notes' }])),
        await ruleOf(tx, (sp) => save(sp, nehaUser, [{ day: 6, title: 'Extra', details: '' }])),
      ];
      const before = await planDone();
      await save(tx, nehaUser, [
        { day: 1, title: ' Welcome and laptop ', details: 'At 10' },
        { day: 3, title: 'First change', details: '' },
      ]);
      const joinerSees = await tx<
        { day: number; title: string | null; details: string | null; can_edit: boolean }[]
      >`
        select day, title, details, can_edit from onboarding_plan(${j.userId}, ${j.onboardingId})`;
      const afterSave = await planDone();
      await save(tx, hrUser, []);
      return { rules, before, joinerSees, afterSave, afterClear: await planDone() };
    });
    expect(result.rules).toEqual([
      'Not allowed: onboarding plan',
      'Not allowed: onboarding plan',
      'plan_invalid',
      'plan_invalid',
    ]);
    expect(result.before).toEqual([false]);
    expect(result.joinerSees.slice(0, 3)).toEqual([
      { day: 1, title: 'Welcome and laptop', details: 'At 10', can_edit: false },
      { day: 2, title: null, details: null, can_edit: false },
      { day: 3, title: 'First change', details: null, can_edit: false },
    ]);
    expect(result.afterSave).toEqual([true]);
    expect(result.afterClear).toEqual([false]);
  });
});

describe('emails', () => {
  it('sends the digest once a weekday to each owner with tasks due, never to the joiner', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      await tx`update onboardings set buddy_id = ${karthik} where id = ${j.onboardingId}`;
      const first = await digest(tx, FRIDAY_BEFORE);
      const again = await digest(tx, FRIDAY_BEFORE);
      const weekend = await digest(tx, SATURDAY_BEFORE);
      const nehaRow = first.find((r) => r.recipient_id === neha);
      await tx`select job_release_onboarding_email('digest', ${neha}, null, ${FRIDAY_BEFORE})`;
      const released = await digest(tx, FRIDAY_BEFORE);
      return { first, again, weekend, nehaRow, released, joiner: j.employeeId };
    });
    const recipients = result.first.map((r) => r.recipient_id);
    expect(recipients).toContain(ananya);
    expect(recipients).toContain(neha);
    expect(recipients).not.toContain(result.joiner);
    expect(result.nehaRow!.items.map((i) => i.title)).toEqual(
      expect.arrayContaining(['Pick a buddy', 'Write the first-week plan']),
    );
    expect(result.nehaRow!.items.find((i) => i.title === 'Pick a buddy')!.late).toBe(true);
    expect(result.again).toEqual([]);
    expect(result.weekend).toEqual([]);
    expect(result.released.map((r) => r.recipient_id)).toEqual([neha]);
  });

  it('nudges a joiner with open to-dos two days before day 1, once', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      const nudges = (today: string) =>
        tx<{ onboarding_id: string; todos: string[] }[]>`
          select onboarding_id, todos from job_claim_joiner_nudges(${today})
          where onboarding_id = ${j.onboardingId}`;
      return {
        early: await nudges('2099-01-29'),
        due: await nudges(SATURDAY_BEFORE),
        again: await nudges('2099-02-01'),
      };
    });
    expect(result.early).toEqual([]);
    expect(result.due).toHaveLength(1);
    expect(result.due[0]!.todos).toContain('Add your bank details for payroll');
    expect(result.again).toEqual([]);
  });

  it('tells the manager once, when the last to-do before day 1 is done', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      const claim = () =>
        tx<{ manager_id: string; joiner: string }[]>`
          select manager_id, joiner from onboarding_claim_ready_email(${j.userId}, ${j.onboardingId}, ${FRIDAY_BEFORE})`;
      const early = await claim();
      await tx`
        update onboarding_tasks set done_at = now()
        where onboarding_id = ${j.onboardingId} and owner = 'joiner' and due_date < ${START}`;
      return { early, ready: await claim(), again: await claim() };
    });
    expect(result.early).toEqual([]);
    expect(result.ready).toEqual([{ manager_id: neha, joiner: 'Tara Test' }]);
    expect(result.again).toEqual([]);
  });

  it('gives the new buddy’s details to HR or the manager, and to nobody else', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      await tx`update onboardings set buddy_id = ${karthik} where id = ${j.onboardingId}`;
      const ask = (actor: string) =>
        tx<{ email: string; joiner: string; tasks: { title: string }[] }[]>`
          select email, joiner, tasks from onboarding_buddy_email(${actor}, ${j.onboardingId})`;
      return { neha: await ask(nehaUser), rahul: await ask(rahulUser) };
    });
    expect(result.neha[0]).toMatchObject({
      email: 'karthik.subramanian@lumen.example',
      joiner: 'Tara Test',
    });
    expect(result.neha[0]!.tasks.map((t) => t.title)).toContain('Lunch on day one');
    expect(result.rahul).toEqual([]);
  });
});

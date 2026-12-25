import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

/** A joiner far enough ahead that "still to join" holds whenever the tests run. */
const START = '2099-02-02';
const TODAY = '2099-01-20';

let hrUser: string;
let itUser: string;
let nehaUser: string;
let rahulUser: string;
let karthikUser: string;
let neha: string;
let karthik: string;
let engineering: string;
let hyderabad: string;

/** Runs one statement in a savepoint and returns 'ok' or the rule it broke; the transaction goes on. */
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

/** HR adds an engineer reporting to Neha, joining on START (or another day). */
const addJoiner = async (tx: postgres.TransactionSql, joinDate = START) => {
  const [row] = await tx<{ employee_id: string }[]>`
    select employee_id from hr_create_employee(
      ${hrUser}, 'Tara Test', 'tara.test@lumen.example', 'Engineer', ${engineering}, ${hyderabad},
      ${neha}, ${joinDate}, 'TST950', '{}', null, 7)`;
  const [onb] = await tx<{ id: string }[]>`
    select id from onboardings where employee_id = ${row!.employee_id}`;
  return { employeeId: row!.employee_id, onboardingId: onb?.id ?? null };
};

const tasks = (tx: postgres.TransactionSql, onboardingId: string) =>
  tx<
    {
      id: string;
      title: string;
      owner: string;
      due_date: string;
      done: boolean;
      link: string | null;
    }[]
  >`
    select id, title, owner::text, due_date::text, done_at is not null as done, link::text
    from onboarding_tasks where onboarding_id = ${onboardingId} order by due_date, title`;

const taskId = async (tx: postgres.TransactionSql, onboardingId: string, title: string) =>
  (await tasks(tx, onboardingId)).find((t) => t.title === title)!.id;

const setDone = (sp: postgres.TransactionSql, actor: string, id: string, done = true) =>
  sp`select onboarding_set_done(${actor}, ${id}, ${done})`;

beforeAll(async () => {
  [hrUser, itUser, nehaUser, rahulUser, karthikUser, neha, karthik] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf('vikram.singh@lumen.example'),
    userIdOf('neha.gupta@lumen.example'),
    userIdOf(PEOPLE.employee),
    userIdOf('karthik.subramanian@lumen.example'),
    employeeIdOf('LUM009'),
    employeeIdOf('LUM012'),
  ]);
  const [ids] = await owner<{ engineering: string; hyderabad: string }[]>`
    select (select id from departments where name = 'Engineering') as engineering,
           (select id from locations where name = 'Hyderabad') as hyderabad`;
  engineering = ids!.engineering;
  hyderabad = ids!.hyderabad;
});

afterAll(closeAll);

describe('starting a checklist', () => {
  it('gives a new joiner the company tasks plus their department’s, due from the start date', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`delete from onboarding_template_tasks where department_id is not null`;
      await tx`
        insert into onboarding_template_tasks (department_id, title, owner, due_days)
        values (${engineering}, 'GitHub access', 'it', -2),
               ((select id from departments where name = 'Sales'), 'CRM seat', 'it', -2)`;
      const joiner = await addJoiner(tx);
      const list = await tasks(tx, joiner.onboardingId!);
      const [onb] = await tx`
        select start_date::text, hr_id from onboardings where id = ${joiner.onboardingId}`;
      const companyCount = await tx<{ n: number }[]>`
        select count(*)::int as n from onboarding_template_tasks where department_id is null`;
      return { list, onb, companyCount: companyCount[0]!.n };
    });
    expect(result.list).toHaveLength(result.companyCount + 1);
    expect(result.list.map((t) => t.title)).toContain('GitHub access');
    expect(result.list.map((t) => t.title)).not.toContain('CRM seat');
    expect(result.list.find((t) => t.title === 'GitHub access')!.due_date).toBe('2099-01-31');
    expect(result.list.find((t) => t.title === 'Laptop ready on their desk')).toMatchObject({
      owner: 'it',
      link: 'laptop',
      done: false,
    });
    expect(result.onb).toEqual({
      start_date: START,
      hr_id: await employeeIdOf('LUM005'),
    });
  });

  it('starts none for someone who already joined', async () => {
    const joiner = await inRollback(owner, (tx) => addJoiner(tx, '2024-04-01'));
    expect(joiner.onboardingId).toBeNull();
  });

  it('moves every due date when the join date moves', async () => {
    const result = await inRollback(owner, async (tx) => {
      const joiner = await addJoiner(tx);
      const before = await tasks(tx, joiner.onboardingId!);
      await tx`update employees set join_date = ${START}::date + 7 where id = ${joiner.employeeId}`;
      const after = await tasks(tx, joiner.onboardingId!);
      const [onb] =
        await tx`select start_date::text from onboardings where id = ${joiner.onboardingId}`;
      return { before, after, onb };
    });
    expect(result.onb).toEqual({ start_date: '2099-02-09' });
    const shifted = result.before.map((t) => {
      const d = new Date(`${t.due_date}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + 7);
      return d.toISOString().slice(0, 10);
    });
    expect(result.after.map((t) => t.due_date)).toEqual(shifted);
  });

  it('ticks the laptop task when IT hands the joiner a laptop', async () => {
    const result = await inRollback(owner, async (tx) => {
      const joiner = await addJoiner(tx);
      const [laptop] = await tx<{ id: string }[]>`
        insert into assets (tag, kind, name, status) values ('LT-950', 'laptop', 'MacBook', 'in_stock')
        returning id`;
      await tx`select asset_assign(${itUser}, ${laptop!.id}, ${joiner.employeeId}, '2099-01-18',
                                   null, null, '2099-01-18')`;
      return tasks(tx, joiner.onboardingId!);
    });
    expect(result.find((t) => t.link === 'laptop')!.done).toBe(true);
    expect(result.find((t) => t.link === 'access_card')!.done).toBe(false);
  });
});

describe('ticking tasks', () => {
  it('lets HR tick anything and everyone else only their own', async () => {
    const result = await inRollback(owner, async (tx) => {
      const joiner = await addJoiner(tx);
      await tx`update onboardings set buddy_id = ${karthik} where id = ${joiner.onboardingId}`;
      const id = (title: string) => taskId(tx, joiner.onboardingId!, title);
      const laptop = await id('Laptop ready on their desk');
      const plan = await id('Write the first-week plan');
      const lunch = await id('Lunch on day one');
      const offer = await id('Send the offer letter and contract');
      return {
        rules: [
          await ruleOf(tx, (sp) => setDone(sp, itUser, laptop)),
          await ruleOf(tx, (sp) => setDone(sp, itUser, plan)),
          await ruleOf(tx, (sp) => setDone(sp, nehaUser, plan)),
          await ruleOf(tx, (sp) => setDone(sp, karthikUser, lunch)),
          await ruleOf(tx, (sp) => setDone(sp, rahulUser, lunch)),
          await ruleOf(tx, (sp) => setDone(sp, nehaUser, offer)),
          await ruleOf(tx, (sp) => setDone(sp, hrUser, offer)),
          await ruleOf(tx, (sp) => setDone(sp, hrUser, laptop, false)),
        ],
        list: await tasks(tx, joiner.onboardingId!),
      };
    });
    expect(result.rules).toEqual([
      'ok',
      'Not allowed: onboarding task',
      'ok',
      'ok',
      'Not allowed: onboarding task',
      'Not allowed: onboarding task',
      'ok',
      'ok',
    ]);
    const done = result.list.filter((t) => t.done).map((t) => t.title);
    expect(done.sort()).toEqual(
      [
        'Lunch on day one',
        'Send the offer letter and contract',
        'Write the first-week plan',
      ].sort(),
    );
  });

  it('shows IT, the manager and the buddy their own tasks, and nobody else', async () => {
    const result = await inRollback(owner, async (tx) => {
      const joiner = await addJoiner(tx);
      await tx`update onboardings set buddy_id = ${karthik} where id = ${joiner.onboardingId}`;
      const mine = (actor: string) =>
        tx<{ owner: string; onboarding_id: string }[]>`
          select owner::text, onboarding_id from onboarding_my_tasks(${actor}, ${TODAY})
          where onboarding_id = ${joiner.onboardingId}`;
      const viewer = await tx<{ can_manage: boolean; open_tasks: number }[]>`
        select can_manage, open_tasks from onboarding_viewer(${karthikUser}, ${TODAY})`;
      return {
        it: new Set((await mine(itUser)).map((t) => t.owner)),
        neha: new Set((await mine(nehaUser)).map((t) => t.owner)),
        karthik: new Set((await mine(karthikUser)).map((t) => t.owner)),
        rahul: await mine(rahulUser),
        viewer: viewer[0],
      };
    });
    expect([...result.it]).toEqual(['it']);
    expect([...result.neha]).toEqual(['manager']);
    expect([...result.karthik]).toEqual(['buddy']);
    expect(result.rahul).toEqual([]);
    expect(result.viewer).toMatchObject({ can_manage: false });
    expect(result.viewer!.open_tasks).toBeGreaterThan(0);
  });

  it('keeps the board for HR and says where each checklist is', async () => {
    const result = await inRollback(owner, async (tx) => {
      const joiner = await addJoiner(tx);
      const row = (actor: string, today: string) =>
        tx<{ stage: string; late: number; done: number; total: number }[]>`
          select stage, late, done, total from onboarding_board(${actor}, ${today})
          where id = ${joiner.onboardingId}`;
      return {
        soon: await row(hrUser, TODAY),
        late: await row(hrUser, '2099-02-01'),
        first30: await row(hrUser, '2099-02-10'),
        done: await row(hrUser, '2099-03-10'),
        refused: await ruleOf(
          tx,
          (sp) => sp`select * from onboarding_board(${nehaUser}, ${TODAY})`,
        ),
        get: await tx`select id from onboarding_get(${nehaUser}, ${joiner.onboardingId}, ${TODAY})`,
      };
    });
    expect(result.soon[0]).toMatchObject({ stage: 'soon', late: 0, done: 0 });
    expect(result.late[0]!.late).toBeGreaterThan(3);
    expect(result.first30[0]!.stage).toBe('first30');
    expect(result.done[0]!.stage).toBe('done');
    expect(result.refused).toBe('Not allowed: onboarding.manage');
    expect(result.get).toEqual([]);
  });
});

describe('changing a checklist', () => {
  it('lets the manager add tasks for themselves, the buddy or the joiner, near the start date', async () => {
    const result = await inRollback(owner, async (tx) => {
      const joiner = await addJoiner(tx);
      const add = (sp: postgres.TransactionSql, actor: string, owner: string, due = START) =>
        sp`select task_id from onboarding_add_task(${actor}, ${joiner.onboardingId}, ' Team lunch ',
             '', ${owner}::onboarding_owner, ${due}, false)`;
      const rules = [
        await ruleOf(tx, (sp) => add(sp, nehaUser, 'manager')),
        await ruleOf(tx, (sp) => add(sp, nehaUser, 'it')),
        await ruleOf(tx, (sp) => add(sp, hrUser, 'it')),
        await ruleOf(tx, (sp) => add(sp, nehaUser, 'joiner', '2099-06-01')),
        await ruleOf(tx, (sp) => add(sp, rahulUser, 'manager')),
      ];
      const added = (await tx<
        { id: string; title: string; hint: string | null; one_off: boolean }[]
      >`
        select id, title, hint, one_off from onboarding_tasks
        where onboarding_id = ${joiner.onboardingId} and one_off order by created_at`)!;
      const template = await taskId(tx, joiner.onboardingId!, 'Write the first-week plan');
      return {
        rules,
        added,
        removes: [
          await ruleOf(
            tx,
            (sp) => sp`select onboarding_remove_task(${karthikUser}, ${added[0]!.id})`,
          ),
          await ruleOf(tx, (sp) => sp`select onboarding_remove_task(${nehaUser}, ${added[0]!.id})`),
          await ruleOf(tx, (sp) => sp`select onboarding_remove_task(${hrUser}, ${template})`),
        ],
      };
    });
    expect(result.rules).toEqual([
      'ok',
      'owner_not_allowed',
      'ok',
      'due_out_of_range',
      'Not allowed: onboarding change',
    ]);
    expect(result.added[0]).toMatchObject({ title: 'Team lunch', hint: null, one_off: true });
    expect(result.removes).toEqual(['Not allowed: onboarding task', 'ok', 'not_one_off']);
  });

  it('ticks "pick a buddy" when one is picked, and unticks it when taken away', async () => {
    const result = await inRollback(owner, async (tx) => {
      const joiner = await addJoiner(tx);
      const buddyTask = async () =>
        (await tasks(tx, joiner.onboardingId!)).find((t) => t.link === 'buddy')!.done;
      const set = (sp: postgres.TransactionSql, actor: string, buddy: string | null) =>
        sp`select onboarding_set_buddy(${actor}, ${joiner.onboardingId}, ${buddy})`;
      const rules = [
        await ruleOf(tx, (sp) => set(sp, nehaUser, joiner.employeeId)),
        await ruleOf(tx, (sp) => set(sp, rahulUser, karthik)),
        await ruleOf(tx, (sp) => set(sp, nehaUser, karthik)),
      ];
      const picked = await buddyTask();
      await set(tx, hrUser, null);
      return { rules, picked, cleared: await buddyTask() };
    });
    expect(result.rules).toEqual(['buddy_invalid', 'Not allowed: onboarding change', 'ok']);
    expect(result.picked).toBe(true);
    expect(result.cleared).toBe(false);
  });
});

describe('templates', () => {
  it('lets HR add and change tasks with sensible owners, and leaves started checklists alone', async () => {
    const result = await inRollback(owner, async (tx) => {
      const joiner = await addJoiner(tx);
      const before = (await tasks(tx, joiner.onboardingId!)).length;
      const save = (
        sp: postgres.TransactionSql,
        actor: string,
        fields: Partial<{ owner: string; due: number; link: string | null; sees: boolean }> = {},
      ) => {
        const f = { owner: 'joiner', due: -3, link: null, sees: false, ...fields };
        return sp<{ task_id: string }[]>`
          select task_id from onboarding_template_save(${actor}, null, ${engineering}, 'Read the handbook',
            null, ${f.owner}::onboarding_owner, ${f.due}, ${f.sees}, ${f.link}::onboarding_link)`;
      };
      const rules = [
        await ruleOf(tx, (sp) => save(sp, nehaUser)),
        await ruleOf(tx, (sp) => save(sp, hrUser, { due: 90 })),
        await ruleOf(tx, (sp) => save(sp, hrUser, { owner: 'hr', link: 'laptop' })),
        await ruleOf(tx, (sp) => save(sp, hrUser, { owner: 'it', link: 'buddy' })),
      ];
      const [row] = await save(tx, hrUser);
      const [saved] = await tx`
        select joiner_sees from onboarding_template_tasks where id = ${row!.task_id}`;
      return { rules, saved, after: (await tasks(tx, joiner.onboardingId!)).length, before };
    });
    expect(result.rules).toEqual([
      'Not allowed: onboarding.manage',
      'due_out_of_range',
      'link_wrong_owner',
      'link_wrong_owner',
    ]);
    expect(result.saved).toEqual({ joiner_sees: true });
    expect(result.after).toBe(result.before);
  });
});

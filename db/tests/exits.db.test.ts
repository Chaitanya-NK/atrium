import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const VARUN = 'varun.chatterjee@lumen.example';
const MANISH = 'manish.pandey@lumen.example';

let hrUser: string;
let rahulUser: string;
let varunUser: string;
let varun: string;
let manish: string;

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

const empOf = async (email: string) =>
  (
    await owner<{ id: string }[]>`
      select e.id from employees e join users u on u.id = e.user_id where u.email = ${email}`
  )[0]!.id;

beforeAll(async () => {
  [hrUser, rahulUser, varunUser] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
    userIdOf(VARUN),
  ]);
  [varun, manish] = await Promise.all([empOf(VARUN), empOf(MANISH)]);
});

afterAll(closeAll);

describe('letter templates', () => {
  it('saves HR wording and refuses fields it cannot fill', async () => {
    const result = await inRollback(owner, async (tx) => ({
      bad: await ruleOf(
        tx,
        (sp) =>
          sp`select exit_letter_template_save(${hrUser}, 'experience', 'Experience letter', 'Hi {nickname}')`,
      ),
      ok: await ruleOf(
        tx,
        (sp) =>
          sp`select exit_letter_template_save(${hrUser}, 'experience', 'Experience letter', 'Thanks, {first_name}.')`,
      ),
      notHr: await ruleOf(
        tx,
        (sp) => sp`select exit_letter_template_save(${rahulUser}, 'experience', 'X', 'Y')`,
      ),
      body: (
        await tx<{ body: string }[]>`
          select body from exit_letter_templates_list(${hrUser}) where kind = 'experience'`
      )[0]!.body,
    }));
    expect(result.bad).toBe('unknown_field');
    expect(result.ok).toBe('ok');
    expect(result.notHr).toMatch(/Not allowed/);
    expect(result.body).toBe('Thanks, {first_name}.');
  });
});

describe("a leaver's letters", () => {
  it('drafts from the template, freezes on approval, and a change takes the approval back', async () => {
    const result = await inRollback(owner, async (tx) => {
      const letters = () =>
        tx<{ kind: string; body: string; custom: boolean; approved: boolean }[]>`
          select kind, body, custom, approved_at is not null as approved
          from exit_person_letters(${hrUser}, ${manish})`;
      const before = await letters();
      const [due] = await tx<{ due: boolean }[]>`
        select due from exit_letter_approve(${hrUser}, ${manish}, 'experience', true, '2027-01-02')`;
      await tx`select exit_letter_template_save(${hrUser}, 'experience', 'Experience letter', 'Changed later.')`;
      const frozen = (await letters()).find((l) => l.kind === 'experience')!;
      await tx`select exit_letter_save(${hrUser}, ${manish}, 'experience', 'Experience letter',
        'Just for Manish, {first_name}.', null)`;
      const edited = (await letters()).find((l) => l.kind === 'experience')!;
      return { before, due: due!.due, frozen, edited };
    });
    expect(result.before.map((l) => [l.kind, l.custom, l.approved])).toEqual([
      ['relieving', false, false],
      ['experience', false, false],
    ]);
    expect(result.due).toBe(false);
    expect(result.frozen.approved).toBe(true);
    expect(result.frozen.body).not.toBe('Changed later.');
    expect(result.edited).toMatchObject({ approved: false, custom: true });
  });

  it('only leavers have letters, and calling off the exit clears them', async () => {
    const result = await inRollback(owner, async (tx) => {
      const rahul = (await tx<{ id: string }[]>`select app_actor_employee(${rahulUser}) as id`)[0]!
        .id;
      const notLeaving = await ruleOf(
        tx,
        (sp) =>
          sp`select exit_letter_approve(${hrUser}, ${rahul}, 'relieving', true, '2027-01-02')`,
      );
      await tx`select exit_letter_approve(${hrUser}, ${manish}, 'relieving', true, '2027-01-02')`;
      await tx`select hr_cancel_offboarding(${hrUser}, ${manish})`;
      const [left] = await tx<{ n: number }[]>`
        select count(*)::int as n from exit_letters where employee_id = ${manish}`;
      return { notLeaving, left: left!.n };
    });
    expect(result.notLeaving).toBe('not_leaving');
    expect(result.left).toBe(0);
  });
});

describe('personal email', () => {
  it('the leaver sets their own; others cannot; work addresses are refused', async () => {
    const result = await inRollback(owner, async (tx) => ({
      own: await ruleOf(
        tx,
        (sp) => sp`select exit_contact_save(${varunUser}, ${varun}, 'Varun.New@Example.com')`,
      ),
      work: await ruleOf(
        tx,
        (sp) => sp`select exit_contact_save(${varunUser}, ${varun}, ${PEOPLE.employee})`,
      ),
      someoneElse: await ruleOf(
        tx,
        (sp) => sp`select exit_contact_save(${rahulUser}, ${varun}, 'x@example.com')`,
      ),
      hrForManish: await ruleOf(
        tx,
        (sp) => sp`select exit_contact_save(${hrUser}, ${manish}, 'manish@example.com')`,
      ),
      mine: (
        await tx<{ personal_email: string; relieving_approved: boolean }[]>`
          select personal_email, relieving_approved from exit_mine(${varunUser})`
      )[0],
      rahulMine: (await tx`select * from exit_mine(${rahulUser})`).length,
    }));
    expect(result.own).toBe('ok');
    expect(result.work).toBe('email_is_work');
    expect(result.someoneElse).toMatch(/Not allowed/);
    expect(result.hrForManish).toBe('ok');
    expect(result.mine).toEqual({
      personal_email: 'varun.new@example.com',
      relieving_approved: true,
    });
    expect(result.rahulMine).toBe(0);
  });
});

describe('the daily job', () => {
  it('sends approved letters from the last day on, files them once, and reminds HR once a day', async () => {
    const result = await inRollback(owner, async (tx) => {
      // The seed puts Varun's last day a few days from today: work from that, not a fixed date.
      const [days] = await tx<{ before: string; last: string; earlier: string }[]>`
        select (last_working_day - 1)::text as before, last_working_day::text as last,
               (last_working_day - 2)::text as earlier
        from employees where id = ${varun}`;
      const { before, last, earlier } = days!;
      const dueBefore = await tx`select letter_id from job_exit_letters_due(${before})`;
      const due = await tx<{ letter_id: string; personal_email: string; heading: string }[]>`
        select letter_id, personal_email, heading from job_exit_letters_due(${last})`;
      const id = due[0]!.letter_id;
      await tx`select job_exit_letter_sent(${id}, ${'letters/t-' + id + '.pdf'}, 'relieving.pdf', 2000)`;
      await tx`select job_exit_letter_sent(${id}, ${'letters/t2-' + id + '.pdf'}, 'relieving.pdf', 2000)`;
      const docs = await tx<{ category: string; title: string }[]>`
        select category, title from employee_documents where employee_id = ${varun} and category = 'letters'`;
      const after = await tx`select letter_id from job_exit_letters_due(${last})`;
      const changeSent = await ruleOf(
        tx,
        (sp) => sp`select exit_letter_approve(${hrUser}, ${varun}, 'relieving', false, ${last})`,
      );
      const first = await tx<{ name: string; missing: number }[]>`
        select name, missing from job_exit_letter_reminders(${earlier})`;
      const again = await tx`select * from job_exit_letter_reminders(${earlier})`;
      return {
        dueBefore: dueBefore.length,
        due,
        docs,
        after: after.length,
        changeSent,
        first,
        again: again.length,
      };
    });
    expect(result.dueBefore).toBe(0);
    expect(result.due).toHaveLength(1);
    expect(result.due[0]).toMatchObject({ personal_email: 'varun.chatterjee88@gmail.com' });
    expect(result.docs).toEqual([{ category: 'letters', title: 'Relieving letter' }]);
    expect(result.after).toBe(0);
    expect(result.changeSent).toBe('already_sent');
    expect(result.first.map((r) => [r.name, r.missing])).toContainEqual(['Varun Chatterjee', 1]);
    expect(result.again).toBe(0);
  });
});

describe('exit interviews', () => {
  it('the leaver answers and can change it; nobody else on their behalf; HR reads it', async () => {
    const save = (sp: postgres.TransactionSql, actor: string, reason: string, ratings: number[]) =>
      sp`select exit_interview_save(${actor}, ${reason}::exit_main_reason, ${ratings[0]!},
        ${ratings[1]!}, ${ratings[2]!}, ${ratings[3]!}, ${ratings[4]!}, 'maybe', 'yes',
        ${'Clearer path to senior roles.'}, ${''})`;
    const result = await inRollback(owner, async (tx) => {
      const [due] = await tx<{ due: boolean }[]>`select due from exit_interview_due(${varunUser})`;
      const badRating = await ruleOf(tx, (sp) => save(sp, varunUser, 'growth', [4, 2, 3, 4, 9]));
      const notLeaving = await ruleOf(tx, (sp) => save(sp, rahulUser, 'growth', [4, 2, 3, 4, 5]));
      await save(tx, varunUser, 'pay', [4, 2, 3, 4, 5]);
      await save(tx, varunUser, 'growth', [4, 2, 3, 4, 5]);
      const [after] = await tx<
        { due: boolean }[]
      >`select due from exit_interview_due(${varunUser})`;
      const [mine] = await tx<{ main_reason: string; right_text: string | null }[]>`
        select main_reason, right_text from exit_interview_mine(${varunUser})`;
      await tx`select exit_notes_save(${hrUser}, ${varun}, 'Offer from a competitor.', true)`;
      const [hr] = await tx<{ main_reason: string; regretted: boolean; notes: string }[]>`
        select main_reason, regretted, notes from exit_interview_for(${hrUser}, ${varun}, current_date)`;
      const rahulReads = await ruleOf(
        tx,
        (sp) => sp`select * from exit_interview_for(${rahulUser}, ${varun}, current_date)`,
      );
      return { due: due!.due, badRating, notLeaving, after: after!.due, mine, hr, rahulReads };
    });
    expect(result.due).toBe(true);
    expect(result.badRating).toBe('rating_invalid');
    expect(result.notLeaving).toBe('not_leaving');
    expect(result.after).toBe(false);
    expect(result.mine).toEqual({ main_reason: 'growth', right_text: null });
    expect(result.hr).toEqual({
      main_reason: 'growth',
      regretted: true,
      notes: 'Offer from a competitor.',
    });
    expect(result.rahulReads).toMatch(/Not allowed/);
  });
});

describe('exit insights', () => {
  it('gives HR quotes, the CEO only totals with small departments merged', async () => {
    const ceoUser = await userIdOf('meera.iyer@lumen.example');
    const result = await inRollback(owner, async (tx) => {
      const read = async (actor: string, asCeo: boolean) =>
        (
          await tx<{ data: Record<string, unknown> }[]>`
            select data from exit_insights(${actor}, current_date, ${asCeo})`
        )[0]!.data;
      return {
        hr: await read(hrUser, false),
        hrAsCeo: await read(hrUser, true),
        ceo: await read(ceoUser, false),
        rahul: await ruleOf(
          tx,
          (sp) => sp`select * from exit_insights(${rahulUser}, current_date, true)`,
        ),
      };
    });
    const depts = (d: Record<string, unknown>) =>
      (d.departments as { department: string; left: number }[]).map((x) => x.department);
    expect(result.hr.viewer).toBe('hr');
    expect(result.hr.left).toBe(14);
    expect((result.hr.quotes as unknown[]).length).toBeGreaterThan(0);
    expect(depts(result.hr)).toContain('Design');
    expect(result.ceo.viewer).toBe('ceo');
    expect(result.ceo.quotes).toEqual([]);
    expect(depts(result.ceo)).not.toContain('Design');
    expect(depts(result.ceo)).toContain('Other');
    expect(result.hrAsCeo).toEqual(result.ceo);
    expect(result.rahul).toMatch(/Not allowed/);
  });
});

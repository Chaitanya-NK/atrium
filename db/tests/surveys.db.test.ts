import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let rahulUser: string;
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

const QUESTIONS = [
  { kind: 'enps', text: 'Recommend us?' },
  { kind: 'rating', text: 'Workload?', low: 'Too much', high: 'Fine' },
  { kind: 'multi', text: 'Blockers?', options: ['Meetings', 'Tools', 'Nothing'] },
  { kind: 'comment', text: 'Anything else?' },
];

/** Today, in the company's time zone, as the functions see it. */
const today = async (tx: postgres.TransactionSql) => {
  const [row] = await tx<{ d: string }[]>`select att_local_today()::text as d`;
  return row!.d;
};

/** A repeating survey for everyone (every 2 weeks, open 5 days) whose first round opens today. */
const createRepeating = async (tx: postgres.TransactionSql) => {
  const [row] = await tx<{ id: string }[]>`
    select * from sv_save(${hrUser}, null, 'Pulse test', '', 2, att_local_today(), null, 5, true,
      true, '[]', ${tx.json(QUESTIONS)}, true)`;
  return row!.id;
};

const questionsOf = (tx: postgres.TransactionSql, roundId: string) =>
  tx<{ id: string; kind: string }[]>`select id, kind from sv_questions(${rahulUser}, ${roundId})`;

const fullAnswers = (qs: { id: string; kind: string }[], enps = 9) =>
  qs.map((q) =>
    q.kind === 'enps'
      ? { question_id: q.id, value: enps }
      : q.kind === 'rating'
        ? { question_id: q.id, value: 4 }
        : q.kind === 'multi'
          ? { question_id: q.id, choices: [0, 2] }
          : { question_id: q.id, comment: 'Fine' },
  );

beforeAll(async () => {
  [rahulUser, hrUser] = await Promise.all([userIdOf(PEOPLE.employee), userIdOf(PEOPLE.hr)]);
});

afterAll(closeAll);

describe('answering', () => {
  it('takes one answer per person per round, kept apart from who answered', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [round] = await tx<{ round_id: string }[]>`
        select round_id from sv_mine(${rahulUser}) where title = 'Fortnightly pulse' and open`;
      const id = round!.round_id;
      const qs = await questionsOf(tx, id);
      const count = async () => {
        const [row] = await tx<{ n: number }[]>`
          select count(*)::int as n from survey_responses where round_id = ${id}`;
        return row!.n;
      };
      const before = await count();
      await tx`select sv_answer(${rahulUser}, ${id}, ${tx.json(fullAnswers(qs))})`;
      const after = await count();
      const again = await ruleOf(
        tx,
        (sp) => sp`select sv_answer(${rahulUser}, ${id}, ${tx.json(fullAnswers(qs))})`,
      );
      const [mine] = await tx<{ answered: boolean }[]>`
        select answered from sv_mine(${rahulUser}) where round_id = ${id}`;
      const [waiting] = await tx<
        { waiting: number }[]
      >`select * from sv_waiting_count(${rahulUser})`;
      const needs = await tx`
        select 1 from notifications where user_id = ${rahulUser} and ref = ${'survey:' + id}
          and needs_action and done_at is null`;
      // Neither side of the split has a person or a time on it.
      const columns = await tx<{ table_name: string; column_name: string }[]>`
        select table_name, column_name from information_schema.columns
        where table_name in ('survey_responses', 'survey_answers', 'survey_participants')
        order by table_name, ordinal_position`;
      return { before, after, again, mine, waiting, needs: needs.length, columns };
    });
    expect(result.after).toBe(result.before + 1);
    expect(result.again).toBe('already_answered');
    expect(result.mine).toEqual({ answered: true });
    expect(result.waiting).toEqual({ waiting: 1 }); // the Hyderabad survey is still open for him
    expect(result.needs).toBe(0);
    const byTable = (t: string) =>
      result.columns.filter((c) => c.table_name === t).map((c) => c.column_name);
    expect(byTable('survey_responses')).toEqual(['id', 'round_id']);
    expect(byTable('survey_answers')).toEqual([
      'response_id',
      'question_id',
      'value',
      'choices',
      'comment',
    ]);
    expect(byTable('survey_participants')).toEqual(['round_id', 'employee_id']);
  });

  it('needs every question but the comment, in range, from someone it asks', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [round] = await tx<{ round_id: string }[]>`
        select round_id from sv_mine(${rahulUser}) where title = 'Fortnightly pulse' and open`;
      const id = round!.round_id;
      const qs = await questionsOf(tx, id);
      const send = (answers: unknown[]) =>
        ruleOf(
          tx,
          (sp) =>
            sp`select sv_answer(${rahulUser}, ${id}, ${tx.json(answers as postgres.JSONValue)})`,
        );
      const all = fullAnswers(qs);
      const enps = qs.find((q) => q.kind === 'enps')!.id;
      const comment = qs.find((q) => q.kind === 'comment')!.id;
      const missing = await send(all.filter((a) => a.question_id === comment));
      const outOfRange = await send(
        all.map((a) => (a.question_id === enps ? { ...a, value: 11 } : a)),
      );
      const noComment = await send(all.filter((a) => a.question_id !== comment));
      // Someone outside Hyderabad isn't asked about the Hyderabad move.
      const [elsewhere] = await tx<{ user_id: string }[]>`
        select e.user_id from employees e join locations l on l.id = e.location_id
        join users u on u.id = e.user_id
        where l.name <> 'Hyderabad' and e.status = 'active' and u.status = 'active'
          and not sv_can_manage(u.id)
        limit 1`;
      const [hyd] = await tx<{ id: string }[]>`
        select r.id from survey_rounds r join surveys s on s.id = r.survey_id
        where s.title = 'Hyderabad office move'`;
      const notAsked = await ruleOf(
        tx,
        (sp) => sp`select * from sv_questions(${elsewhere!.user_id}, ${hyd!.id})`,
      );
      return { missing, outOfRange, noComment, notAsked };
    });
    expect(result.missing).toBe('missing_answer');
    expect(result.outOfRange).toBe('invalid_answer');
    expect(result.noComment).toBe('ok');
    expect(result.notAsked).toBe('not_found');
  });
});

describe('managing', () => {
  it('lets only survey managers create, keeps groups to 5 or more, and freezes started surveys', async () => {
    const result = await inRollback(owner, async (tx) => {
      const save = (
        user: string,
        o: { all?: boolean; audience?: unknown[]; opens?: string } = {},
      ) =>
        ruleOf(
          tx,
          (sp) => sp`
            select * from sv_save(${user}, null, 'Test', '', null,
              ${o.opens ?? null}::date + 0, ${o.opens ?? null}::date + 7, null, true,
              ${o.all ?? true}, ${tx.json((o.audience ?? []) as postgres.JSONValue)}, ${tx.json(QUESTIONS)}, true)`,
        );
      const day = await today(tx);
      const [small] = await tx<{ id: string }[]>`
        select t.id from teams t
        where (select count(*) from employees e where e.team_id = t.id
               and e.status in ('active', 'notice_period') and e.archived_at is null) between 1 and 4
        limit 1`;
      const [pulse] = await tx<
        { id: string }[]
      >`select id from surveys where title = 'Fortnightly pulse'`;
      return {
        employee: await save(rahulUser, { opens: day }),
        hr: await save(hrUser, { opens: day }),
        past: await save(hrUser, { opens: '2020-01-01' }),
        small: small
          ? await save(hrUser, {
              opens: day,
              all: false,
              audience: [{ kind: 'team', id: small.id }],
            })
          : 'group_too_small',
        started: await ruleOf(tx, (sp) => sp`select sv_delete(${hrUser}, ${pulse!.id})`),
        templates: (await tx`select key from sv_templates(${hrUser})`).length,
      };
    });
    expect(result.employee).toBe('forbidden');
    expect(result.hr).toBe('ok');
    expect(result.past).toBe('in_the_past');
    expect(result.small).toBe('group_too_small');
    expect(result.started).toBe('started');
    expect(result.templates).toBe(5);
  });
});

describe('the daily job', () => {
  it('opens rounds, reminds people who have not answered, closes, and starts the next round', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await createRepeating(tx);
      const day = await today(tx);
      const plus = async (n: number) => {
        const [row] = await tx<{ d: string }[]>`select (${day}::date + ${n}::int)::text as d`;
        return row!.d;
      };
      const told = async (type: string) => {
        const [row] = await tx<{ n: number }[]>`
          select count(*)::int as n from notifications n
          join survey_rounds r on n.ref like 'survey:' || r.id || '%'
          where r.survey_id = ${id} and n.type = ${type}`;
        return row!.n;
      };
      const rounds = () =>
        tx<{ number: number; opened: boolean; finished: boolean }[]>`
          select number, opened_at is not null as opened, finished_at is not null as finished
          from survey_rounds where survey_id = ${id} order by number`;

      await tx`select * from job_surveys_run(${day}::date)`;
      const opened = await told('survey.open');
      const [round] = await tx<
        { id: string }[]
      >`select id from survey_rounds where survey_id = ${id}`;
      // Rahul answers before the reminder.
      await tx`select sv_answer(${rahulUser}, ${round!.id}, ${tx.json(fullAnswers(await questionsOf(tx, round!.id)))})`;
      await tx`select * from job_surveys_run(${await plus(2)}::date)`;
      await tx`select * from job_surveys_run(${await plus(3)}::date)`;
      const reminded = await told('survey.reminder');
      const [rahulReminded] = await tx<{ n: number }[]>`
        select count(*)::int as n from notifications
        where user_id = ${rahulUser} and ref = ${'survey:' + round!.id + ':reminder'}`;
      await tx`select * from job_surveys_run(${await plus(5)}::date)`;
      const [stillNeeded] = await tx<{ n: number }[]>`
        select count(*)::int as n from notifications
        where ref like ${'survey:' + round!.id + '%'} and needs_action and done_at is null`;
      const afterClose = await rounds();
      await tx`select * from job_surveys_run(${await plus(14)}::date)`;
      const next = await rounds();
      return {
        opened,
        reminded,
        rahulReminded: rahulReminded!.n,
        stillNeeded: stillNeeded!.n,
        afterClose,
        next,
      };
    });
    expect(result.opened).toBeGreaterThan(20);
    // Everyone told minus Rahul, once (the second run doesn't remind again).
    expect(result.reminded).toBe(result.opened - 1);
    expect(result.rahulReminded).toBe(0);
    expect(result.stillNeeded).toBe(0);
    expect(result.afterClose).toEqual([{ number: 1, opened: true, finished: true }]);
    expect(result.next).toEqual([
      { number: 1, opened: true, finished: true },
      { number: 2, opened: true, finished: false },
    ]);
  });
});

describe('results', () => {
  it('shows a round only from 5 answers, to survey managers, and adds up', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [pulse] = await tx<
        { id: string }[]
      >`select id from surveys where title = 'Fortnightly pulse'`;
      const rounds = await tx<
        { round_id: string; number: number; shown: boolean; answered: number }[]
      >`
        select round_id, number, shown, answered from sv_rounds(${hrUser}, ${pulse!.id})`;
      const open = rounds.find((r) => r.number === 6)!;
      const closed = rounds.find((r) => r.number === 5)!;
      const hidden = await ruleOf(
        tx,
        (sp) => sp`select * from sv_results(${hrUser}, ${open.round_id})`,
      );
      const hiddenCsv = await ruleOf(
        tx,
        (sp) => sp`select * from sv_export(${hrUser}, ${open.round_id})`,
      );
      const employee = await ruleOf(
        tx,
        (sp) => sp`select * from sv_results(${rahulUser}, ${closed.round_id})`,
      );
      const rows = await tx<{ kind: string; responses: number; counts: number[] }[]>`
        select kind, responses, counts from sv_results(${hrUser}, ${closed.round_id})`;
      const csv = await tx`select * from sv_export(${hrUser}, ${closed.round_id})`;
      return { open, closed, hidden, hiddenCsv, employee, rows, csv: csv.length };
    });
    expect(result.open.shown).toBe(false);
    expect(result.closed.shown).toBe(true);
    expect(result.hidden).toBe('hidden');
    expect(result.hiddenCsv).toBe('hidden');
    expect(result.employee).toBe('forbidden');
    for (const row of result.rows.filter((r) => ['enps', 'rating'].includes(r.kind))) {
      expect(row.counts.reduce((a, b) => a + b, 0)).toBe(row.responses);
    }
    expect(result.rows.find((r) => r.kind === 'enps')!.counts).toHaveLength(11);
    expect(result.csv).toBe(result.closed.answered);
  });
});

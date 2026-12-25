import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

/** A week no seed touches: Monday 8 March 2027, with a holiday on the Wednesday. */
const WEEK = '2027-03-08';
const TODAY = '2027-03-12';
const HOLIDAY = '2027-03-10';

let rahulUser: string;
let chaitanyaUser: string;
let hrUser: string;
let managerUser: string;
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

/** Rahul on one active project (60%) for the week, and a holiday mid-week. */
const arrange = async (tx: postgres.TransactionSql) => {
  await tx`delete from timesheets where week_start = ${WEEK}`;
  await tx`delete from holidays where date = ${HOLIDAY}`;
  await tx`insert into holidays (location_id, date, name) values (null, ${HOLIDAY}, 'Test day')`;
  await tx`update employees set status = 'active', archived_at = null where id = ${rahul}`;
  const [project] = await tx<{ id: string }[]>`
    insert into projects (code, name, status, billable, client, start_date)
    values ('TSX', 'Timesheet test', 'active', true, 'Acme', '2027-01-01') returning id`;
  await tx`insert into project_members (project_id, employee_id, role, allocation, joined_on)
           values (${project!.id}, ${rahul}, 'Frontend', 60, '2027-01-01')`;
  const [bucket] = await tx<{ id: string }[]>`select id from time_buckets where code = 'MTG'`;
  return { project: project!.id, bucket: bucket!.id };
};

const save = (sp: postgres.TransactionSql, actor: string, entries: unknown[], week = WEEK) =>
  sp<
    { total: string }[]
  >`select total from ts_week_save(${actor}, ${week}, ${sp.json(entries as postgres.JSONValue)}, ${TODAY})`;

beforeAll(async () => {
  [rahulUser, chaitanyaUser, hrUser, managerUser, rahul] = await Promise.all([
    userIdOf(PEOPLE.employee),
    userIdOf(PEOPLE.admin),
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.manager),
    employeeIdOf('LUM014'),
  ]);
});

afterAll(closeAll);

describe('timesheets', () => {
  it('reads an untouched week as a draft: days, expected hours and the plan per project', async () => {
    const [week] = await inRollback(owner, async (tx) => {
      await arrange(tx);
      return tx<
        {
          status: string;
          expected: string;
          days: { day: string; kind: string; label: string | null }[];
          rows: { code: string; planned: number; billable: boolean }[];
          buckets: { code: string }[];
          manager_name: string;
        }[]
      >`select status, expected, days, rows, buckets, manager_name from ts_week_get(${rahulUser}, ${WEEK})`;
    });
    expect(week!.status).toBe('draft');
    expect(week!.days.map((d) => d.kind)).toEqual([
      'work',
      'work',
      'holiday',
      'work',
      'work',
      'weekend',
      'weekend',
    ]);
    expect(Number(week!.expected)).toBe(32);
    const tsx = week!.rows.find((r) => r.code === 'TSX');
    expect(tsx).toMatchObject({ planned: 19, billable: true });
    expect(week!.buckets.map((b) => b.code)).toEqual(['MTG', 'LRN', 'ADM']);
    expect(week!.manager_name).toBe('Chaitanya');
  });

  it('saves the week as a whole and checks every hour', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { project, bucket } = await arrange(tx);
      const ok = (day: string, hours: number) => ({ project_id: project, day, hours });
      const [saved] = await save(tx, rahulUser, [
        ok('2027-03-08', 7.5),
        { bucket_id: bucket, day: '2027-03-08', hours: 0.5 },
        ok('2027-03-13', 2),
      ]);
      const [again] = await save(tx, rahulUser, [ok('2027-03-09', 8)]);
      const rules: string[] = [];
      for (const entries of [
        [ok('2027-03-09', 7.3)],
        [ok('2027-03-09', 20), { bucket_id: bucket, day: '2027-03-09', hours: 5 }],
        [ok(HOLIDAY, 4)],
        [ok('2027-03-15', 4)],
        [{ project_id: '00000000-0000-0000-0000-000000000000', day: '2027-03-09', hours: 4 }],
      ]) {
        rules.push(await ruleOf(tx, (sp) => save(sp, rahulUser, entries)));
      }
      const future = await ruleOf(tx, (sp) => save(sp, rahulUser, [], '2027-03-15'));
      const tuesday = await ruleOf(tx, (sp) => save(sp, rahulUser, [], '2027-03-09'));
      const [count] = await tx<{ n: number }[]>`
        select count(*)::int as n from timesheet_entries x join timesheets t on t.id = x.timesheet_id
        where t.employee_id = ${rahul} and t.week_start = ${WEEK}`;
      return {
        saved: Number(saved!.total),
        again: Number(again!.total),
        rules,
        future,
        tuesday,
        n: count!.n,
      };
    });
    expect(result.saved).toBe(10);
    expect(result.again).toBe(8);
    expect(result.n).toBe(1);
    expect(result.rules).toEqual([
      'hours_invalid',
      'day_over_24',
      'day_not_open',
      'day_outside_week',
      'project_not_yours',
    ]);
    expect(result.future).toBe('week_future');
    expect(result.tuesday).toBe('week_invalid');
  });

  it('submits once, locks the week, and lets the manager send it back and then approve it', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { project } = await arrange(tx);
      const empty = await ruleOf(tx, (sp) => sp`select ts_week_submit(${rahulUser}, ${WEEK})`);
      await save(tx, rahulUser, [{ project_id: project, day: '2027-03-08', hours: 8 }]);
      await tx`select ts_week_submit(${rahulUser}, ${WEEK})`;
      const locked = await ruleOf(tx, (sp) =>
        save(sp, rahulUser, [{ project_id: project, day: '2027-03-08', hours: 4 }]),
      );
      const [listed] = await tx<{ timesheet_id: string; total: string; expected: string }[]>`
        select timesheet_id, total, expected from ts_list_approvals(${chaitanyaUser})
        where employee_id = ${rahul} and week_start = ${WEEK}`;
      const id = listed!.timesheet_id;
      const notManager = await ruleOf(
        tx,
        (sp) => sp`select ts_decide(${managerUser}, ${id}, true, null)`,
      );
      const noNote = await ruleOf(
        tx,
        (sp) => sp`select ts_decide(${chaitanyaUser}, ${id}, false, ' ')`,
      );
      await tx`select ts_decide(${chaitanyaUser}, ${id}, false, 'Split Thursday')`;
      const [back] = await tx<{ status: string; return_note: string }[]>`
        select status, return_note from ts_week_get(${rahulUser}, ${WEEK})`;
      await save(tx, rahulUser, [{ project_id: project, day: '2027-03-09', hours: 8 }]);
      await tx`select ts_week_submit(${rahulUser}, ${WEEK})`;
      await tx`select ts_decide(${chaitanyaUser}, ${id}, true, null)`;
      const twice = await ruleOf(
        tx,
        (sp) => sp`select ts_decide(${chaitanyaUser}, ${id}, true, null)`,
      );
      const [done] = await tx<
        { status: string }[]
      >`select status from ts_week_get(${rahulUser}, ${WEEK})`;
      return {
        empty,
        locked,
        total: Number(listed!.total),
        expected: Number(listed!.expected),
        notManager,
        noNote,
        back,
        twice,
        done: done!.status,
      };
    });
    expect(result).toMatchObject({
      empty: 'week_empty',
      locked: 'week_locked',
      total: 8,
      expected: 32,
      noNote: 'note_required',
      back: { status: 'returned', return_note: 'Split Thursday' },
      twice: 'not_submitted',
      done: 'approved',
    });
    expect(result.notManager).toContain('timesheet.approve');
  });

  it('lets HR reopen an approved week, but nobody approves their own', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { project } = await arrange(tx);
      await save(tx, rahulUser, [{ project_id: project, day: '2027-03-08', hours: 8 }]);
      await tx`select ts_week_submit(${rahulUser}, ${WEEK})`;
      const [row] = await tx<{ id: string }[]>`
        select id from timesheets where employee_id = ${rahul} and week_start = ${WEEK}`;
      const own = await ruleOf(
        tx,
        (sp) => sp`select ts_decide(${rahulUser}, ${row!.id}, true, null)`,
      );
      await tx`select ts_decide(${hrUser}, ${row!.id}, true, null)`;
      const byManager = await ruleOf(
        tx,
        (sp) => sp`select ts_reopen(${managerUser}, ${row!.id}, 'x')`,
      );
      await tx`select ts_reopen(${hrUser}, ${row!.id}, 'Wrong project')`;
      const [after] = await tx<
        { status: string }[]
      >`select status from ts_week_get(${rahulUser}, ${WEEK})`;
      return { own, byManager, status: after!.status };
    });
    expect(result.own).toBe('own_timesheet');
    expect(result.byManager).toContain('timesheet.manage');
    expect(result.status).toBe('returned');
  });

  it("lists direct reports who haven't submitted, with their draft hours", async () => {
    const rows = await inRollback(owner, async (tx) => {
      const { project } = await arrange(tx);
      await save(tx, rahulUser, [{ project_id: project, day: '2027-03-08', hours: 6 }]);
      return tx<{ employee_id: string; draft_hours: string }[]>`
        select employee_id, draft_hours from ts_list_missing(${chaitanyaUser}, ${WEEK})`;
    });
    expect(Number(rows.find((r) => r.employee_id === rahul)?.draft_hours)).toBe(6);
  });

  it("adds up a project's hours: submitted and approved count, drafts don't", async () => {
    const result = await inRollback(owner, async (tx) => {
      const { project } = await arrange(tx);
      await save(tx, rahulUser, [
        { project_id: project, day: '2027-03-08', hours: 6 },
        { project_id: project, day: '2027-03-09', hours: 5 },
      ]);
      const draft = await tx<{ logged: string }[]>`
        select logged from ts_project_hours(${hrUser}, ${project}, ${WEEK}, '2027-03-14')
        where employee_id = ${rahul}`;
      await tx`select ts_week_submit(${rahulUser}, ${WEEK})`;
      const [row] = await tx<
        { planned: string; logged: string; waiting: string; allocation: number }[]
      >`
        select planned, logged, waiting, allocation
        from ts_project_hours(${hrUser}, ${project}, ${WEEK}, '2027-03-14') where employee_id = ${rahul}`;
      const outsider = await ruleOf(
        tx,
        (sp) =>
          sp`select * from ts_project_hours(${managerUser}, ${project}, ${WEEK}, '2027-03-14')`,
      );
      return { draft: Number(draft[0]!.logged), row, outsider };
    });
    expect(result.draft).toBe(0);
    expect(Number(result.row!.planned)).toBe(19);
    expect(Number(result.row!.logged)).toBe(11);
    expect(Number(result.row!.waiting)).toBe(11);
    expect(result.row!.allocation).toBe(60);
    expect(result.outsider).toContain('timesheet.report');
  });

  it("reports hours by line and each person's weeks, for HR only", async () => {
    const result = await inRollback(owner, async (tx) => {
      const { project, bucket } = await arrange(tx);
      await save(tx, rahulUser, [
        { project_id: project, day: '2027-03-08', hours: 6 },
        { bucket_id: bucket, day: '2027-03-08', hours: 2 },
      ]);
      await tx`select ts_week_submit(${rahulUser}, ${WEEK})`;
      const lines = await tx<
        { code: string; hours: string; billable: boolean; client: string | null }[]
      >`
        select code, hours, billable, client from ts_report_lines(${hrUser}, '2027-03-01', '2027-03-31')
        where employee_id = ${rahul} order by code`;
      const [person] = await tx<
        { expected: string; weeks: { week_start: string; status: string | null }[] }[]
      >`
        select expected, weeks from ts_report_people(${hrUser}, '2027-03-01', '2027-03-31')
        where employee_id = ${rahul}`;
      const refused = await ruleOf(
        tx,
        (sp) => sp`select * from ts_report_lines(${managerUser}, '2027-03-01', '2027-03-31')`,
      );
      return { lines, person, refused };
    });
    expect(result.lines.map((l) => [l.code, Number(l.hours), l.billable])).toEqual([
      ['MTG', 2, false],
      ['TSX', 6, true],
    ]);
    expect(result.person!.weeks.find((w) => w.week_start === WEEK)?.status).toBe('submitted');
    expect(result.person!.weeks[0]!.week_start).toBe('2027-03-01');
    expect(result.refused).toContain('timesheet.report');
  });

  it('claims each missing week for a reminder once, and never on a weekend', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const monday = '2027-03-15';
      const first = await tx<{ employee_id: string; week_start: string }[]>`
        select employee_id, week_start::text from job_claim_timesheet_reminders(${monday})`;
      const again = await tx`select * from job_claim_timesheet_reminders('2027-03-16')`;
      await tx`select job_release_timesheet_reminder(${rahul}, ${WEEK})`;
      const retried = await tx<{ employee_id: string }[]>`
        select employee_id from job_claim_timesheet_reminders('2027-03-17')`;
      const saturday = await tx`select * from job_claim_timesheet_reminders('2027-03-20')`;
      return {
        first,
        again: again.length,
        retried: retried.map((r) => r.employee_id),
        saturday: saturday.length,
      };
    });
    const mine = result.first.find((r) => r.employee_id === rahul);
    expect(mine?.week_start).toBe(WEEK);
    expect(result.again).toBe(0);
    expect(result.retried).toEqual([rahul]);
    expect(result.saturday).toBe(0);
  });

  it("keeps the shared pieces away from the app's login", async () => {
    await expect(app`select * from ts_week_days(${rahul}, ${WEEK})`).rejects.toThrow(
      /permission denied/,
    );
  });
});

import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const TODAY = '2026-12-16';

let hr: string;
let hrEmployee: string;
let employee: string;
// Each test first sets the line it needs: Aman (LUM018) → Kavya (LUM003) → Meera (LUM001).
let aman: string;
let kavya: string;
let meera: string;

/** Known starting values, whatever edits the local database has seen. Rolled back after each test. */
const arrange = async (tx: postgres.TransactionSql) => {
  await tx`
    update employees set status = 'active', archived_at = null, last_working_day = null,
      exit_reason = null, exit_note = null, exit_reports_to = null
    where id in (${aman}, ${kavya}, ${meera})`;
  await tx`
    update users set status = 'active'
    where id in (select user_id from employees where id in (${aman}, ${kavya}, ${meera}))`;
  await tx`update employees set manager_id = ${kavya}, join_date = '2022-11-01' where id = ${aman}`;
  await tx`update employees set manager_id = ${meera} where id = ${kavya}`;
  await tx`update employees set manager_id = null where id = ${meera}`;
};

const schedule = (
  tx: postgres.TransactionSql,
  id: string,
  lastDay: string,
  reportsTo: string | null = null,
  actor = hr,
) => tx`
  select exited from hr_schedule_offboarding(
    ${actor}, ${id}, ${lastDay}, 'resigned', ${reportsTo}, 'Moving to a startup', ${TODAY})`;

const ruleOf = (tx: postgres.TransactionSql, call: (sp: postgres.TransactionSql) => unknown) =>
  tx
    .savepoint((sp) => call(sp) as Promise<unknown>)
    .then(
      () => 'accepted',
      (error: { message: string }) => error.message,
    );

const stateOf = async (tx: postgres.TransactionSql, id: string) => {
  const [row] = await tx<{ status: string; user_status: string; archived: boolean }[]>`
    select e.status::text, u.status::text as user_status, e.archived_at is not null as archived
    from employees e join users u on u.id = e.user_id where e.id = ${id}`;
  return row!;
};

beforeAll(async () => {
  [hr, employee, hrEmployee, aman, kavya, meera] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
    employeeIdOf('LUM005'),
    employeeIdOf('LUM018'),
    employeeIdOf('LUM003'),
    employeeIdOf('LUM001'),
  ]);
});

afterAll(closeAll);

describe('offboarding', () => {
  it('keeps them working until their last day, then the daily job finishes the exit', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [kavyaUser] = await tx<{ user_id: string }[]>`
        select user_id from employees where id = ${kavya}`;
      await tx`
        insert into sessions (id, user_id, expires_at)
        values ('test-session-kavya', ${kavyaUser!.user_id}, now() + interval '1 day')`;

      const scheduled = await schedule(tx, kavya, '2026-12-31', meera);
      const whileLeaving = {
        state: await stateOf(tx, kavya),
        inPickers: await tx`select id from people_list_options(${hr}) where id = ${kavya}`,
      };
      // Only Kavya matters here: anyone else already leaving in a local database may be due too.
      const run = (day: string) => tx<{ employee_id: string }[]>`
        select employee_id from job_run_offboarding(${day}) where employee_id = ${kavya}`;
      const onTheDay = await run('2026-12-31');
      const dayAfter = await run('2027-01-01');
      const again = await run('2027-01-02');

      return {
        scheduled,
        whileLeaving,
        onTheDay,
        dayAfter,
        again,
        after: await stateOf(tx, kavya),
        sessions: await tx`select id from sessions where user_id = ${kavyaUser!.user_id}`,
        amanManager: await tx`select manager_id from employees where id = ${aman}`,
        inPickers: await tx`select id from people_list_options(${hr}) where id = ${kavya}`,
        audit: await tx`
          select details from audit_log
          where action = 'employee.exited' and entity_id = ${kavya}`,
      };
    });

    expect(result.scheduled).toEqual([{ exited: false }]);
    expect(result.whileLeaving.state).toEqual({
      status: 'notice_period',
      user_status: 'active',
      archived: false,
    });
    expect(result.whileLeaving.inPickers).toHaveLength(1);
    expect(result.onTheDay).toHaveLength(0);
    expect(result.dayAfter).toEqual([{ employee_id: kavya }]);
    expect(result.again).toHaveLength(0);
    expect(result.after).toEqual({ status: 'exited', user_status: 'disabled', archived: true });
    expect(result.sessions).toHaveLength(0);
    expect(result.amanManager).toEqual([{ manager_id: meera }]);
    expect(result.inPickers).toHaveLength(0);
    expect(result.audit[0]!.details).toMatchObject({
      reports_to: 'Meera Iyer',
      last_working_day: '2026-12-31',
    });
    expect(result.audit[0]!.details.reports_moved).toContain('Aman Malhotra');
  });

  it('a last day already past finishes the exit at once', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      return { scheduled: await schedule(tx, aman, '2026-12-10'), state: await stateOf(tx, aman) };
    });
    expect(result.scheduled).toEqual([{ exited: true }]);
    expect(result.state.status).toBe('exited');
  });

  it('checks who takes the team, the date, and that HR is not offboarding themselves', async () => {
    const rules = await inRollback(owner, async (tx) => {
      await arrange(tx);
      return {
        noHeir: await ruleOf(tx, (sp) => schedule(sp, kavya, '2026-12-31')),
        heirInTeam: await ruleOf(tx, (sp) => schedule(sp, kavya, '2026-12-31', aman)),
        heirIsThem: await ruleOf(tx, (sp) => schedule(sp, kavya, '2026-12-31', kavya)),
        beforeJoin: await ruleOf(tx, (sp) => schedule(sp, aman, '2020-01-01')),
        self: await ruleOf(tx, (sp) => schedule(sp, hrEmployee, '2026-12-31', meera)),
      };
    });
    expect(rules).toEqual({
      noHeir: 'reports_need_manager',
      heirInTeam: 'reports_to_in_team',
      heirIsThem: 'reports_to_in_team',
      beforeJoin: 'last_day_before_join',
      self: 'cannot_offboard_self',
    });
  });

  it('cancelling puts them back to Active and clears the plan', async () => {
    const row = await inRollback(owner, async (tx) => {
      await arrange(tx);
      await schedule(tx, aman, '2026-12-31');
      await tx`select hr_cancel_offboarding(${hr}, ${aman})`;
      const [r] = await tx`
        select status::text, last_working_day, exit_reason, exit_note
        from employees where id = ${aman}`;
      return r;
    });
    expect(row).toEqual({
      status: 'active',
      last_working_day: null,
      exit_reason: null,
      exit_note: null,
    });
  });

  it("is HR's alone, and the exit step can't be run by the app on its own", async () => {
    await expect(
      inRollback(app, (tx) => schedule(tx, aman, '2026-12-31', null, employee)),
    ).rejects.toMatchObject({ code: 'AT403' });
    await expect(app`select hr_finish_exit(${aman}, null)`).rejects.toMatchObject({
      code: '42501',
    });
  });
});

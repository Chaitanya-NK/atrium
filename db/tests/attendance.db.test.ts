import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let rahulUser: string;
let rahul: string;
let managerUser: string; // Chaitanya, Rahul's manager
let otherUser: string; // Aditya: neither his manager nor HR
let today: string;

/** Rahul works here, reports to Chaitanya, and has no attendance yet. */
const arrange = async (tx: postgres.TransactionSql) => {
  const chaitanya = await employeeIdOf('LUM031');
  await tx`update employees set status = 'active', archived_at = null, join_date = '2024-01-01',
                                manager_id = ${chaitanya}
           where id = ${rahul}`;
  await tx`delete from attendance_fixes where employee_id = ${rahul}`;
  await tx`delete from attendance_days where employee_id = ${rahul}`;
};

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

beforeAll(async () => {
  [rahulUser, rahul, managerUser] = await Promise.all([
    userIdOf(PEOPLE.employee),
    employeeIdOf('LUM014'),
    userIdOf(PEOPLE.admin),
  ]);
  const [aditya] = await owner<
    { user_id: string }[]
  >`select user_id from employees where emp_code = 'LUM010'`;
  otherUser = aditya!.user_id;
  const [row] = await owner<{ d: string }[]>`select att_local_today()::text as d`;
  today = row!.d;
});

afterAll(closeAll);

describe('clocking in and out', () => {
  it('clocks in once, out once, and refuses the rest', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const outFirst = await ruleOf(tx, (sp) => sp`select * from att_clock_out(${rahulUser})`);
      await tx`select * from att_clock_in(${rahulUser}, 'remote')`;
      const inAgain = await ruleOf(
        tx,
        (sp) => sp`select * from att_clock_in(${rahulUser}, 'office')`,
      );
      const [card] = await tx<{ day: string; mode: string; clock_out: Date | null }[]>`
        select day, mode, clock_out from att_get_today(${rahulUser})`;
      await tx`select * from att_clock_out(${rahulUser})`;
      const outAgain = await ruleOf(tx, (sp) => sp`select * from att_clock_out(${rahulUser})`);
      return { outFirst, inAgain, card, outAgain };
    });
    expect(result.outFirst).toBe('not_clocked_in');
    expect(result.inAgain).toBe('already_clocked_in');
    expect(result.card).toMatchObject({ day: today, mode: 'remote', clock_out: null });
    expect(result.outAgain).toBe('already_clocked_out');
  });
});

describe('the month', () => {
  it('says what each day was: a record beats a holiday, then holiday, leave, weekend, absent', async () => {
    const kinds = await inRollback(owner, async (tx) => {
      await arrange(tx);
      // A Monday in a month that's over: two months back.
      const [week] = await tx<{ monday: string; month: string }[]>`
        select (m + ((8 - extract(isodow from m)::int) % 7))::text as monday, m::text as month
        from (select (date_trunc('month', att_local_today()) - interval '2 months')::date as m) x`;
      const { monday, month } = week!;
      const at = (offset: number, time: string) =>
        tx`select att_local_moment(${monday}::date + ${offset}::int, ${time}::time) as t`.then(
          (r) => r[0]!.t,
        );
      // Mon: worked (on a holiday); Tue: no clock-out; Wed: holiday; Thu: leave; Fri: nothing.
      await tx`insert into attendance_days (employee_id, day, clock_in, clock_out, mode)
               values (${rahul}, ${monday}::date, ${await at(0, '09:00')}, ${await at(0, '18:00')}, 'office'),
                      (${rahul}, ${monday}::date + 1, ${await at(1, '09:00')}, null, 'remote')`;
      await tx`insert into holidays (location_id, date, name) values
                 (null, ${monday}::date, 'Test holiday A'), (null, ${monday}::date + 2, 'Test holiday B')`;
      await tx`insert into leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason, status)
               select ${rahul}, id, ${monday}::date + 3, ${monday}::date + 3, 1, 'Away', 'approved'
               from leave_types where code = 'casual'`;
      const rows = await tx<
        { day: string; kind: string; minutes: number | null; label: string | null }[]
      >`
        select day, kind, minutes, label from att_month(${rahulUser}, null, ${month}::date)`;
      return { monday, rows };
    });
    const at = (offset: number) => {
      const d = new Date(`${kinds.monday}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + offset);
      return kinds.rows.find((r) => r.day === d.toISOString().slice(0, 10));
    };
    expect(at(0)).toMatchObject({ kind: 'worked', minutes: 540 });
    expect(at(1)).toMatchObject({ kind: 'missing' });
    expect(at(2)).toMatchObject({ kind: 'holiday', label: 'Test holiday B' });
    expect(at(3)).toMatchObject({ kind: 'leave', label: 'Casual leave' });
    expect(at(4)).toMatchObject({ kind: 'absent' });
    expect(at(5)).toMatchObject({ kind: 'weekend' });
  });

  it("lets a manager read their report's month, and nobody else", async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const month = `${today.slice(0, 7)}-01`;
      const manager = await ruleOf(
        tx,
        (sp) => sp`select * from att_month(${managerUser}, ${rahul}, ${month}::date)`,
      );
      const other = await inRollback(
        app,
        (atx) => atx`select * from att_month(${otherUser}, ${rahul}, ${month}::date)`,
      ).then(
        () => 'ok',
        (e: { code: string }) => e.code,
      );
      return { manager, other };
    });
    expect(result.manager).toBe('ok');
    expect(result.other).toBe('AT403');
  });
});

describe('fix requests', () => {
  /** A missed clock-out a few working days back, so a fix has something to change. */
  const missedDay = async (tx: postgres.TransactionSql) => {
    const [row] = await tx<{ d: string }[]>`
      select (att_local_today() - 7)::text as d`;
    const d = row!.d;
    await tx`insert into attendance_days (employee_id, day, clock_in, mode)
             values (${rahul}, ${d}::date, att_local_moment(${d}::date, '09:40'), 'office')`;
    return d;
  };

  it('goes to the manager, who approves it: the day takes the asked times', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const d = await missedDay(tx);
      await tx`select * from att_request_fix(${rahulUser}, ${d}::date, '09:30', '18:45', 'office', 'Forgot to clock out')`;
      const again = await ruleOf(
        tx,
        (sp) =>
          sp`select * from att_request_fix(${rahulUser}, ${d}::date, '09:30', '18:00', 'office', 'Again')`,
      );
      const [waiting] = await tx<{ fix_id: string; recorded_out: Date | null }[]>`
        select fix_id, recorded_out from att_list_fix_approvals(${managerUser}) where employee_id = ${rahul}`;
      const own = await ruleOf(
        tx,
        (sp) => sp`select * from att_decide_fix(${rahulUser}, ${waiting!.fix_id}, true, null)`,
      );
      const silentReject = await ruleOf(
        tx,
        (sp) => sp`select * from att_decide_fix(${managerUser}, ${waiting!.fix_id}, false, '  ')`,
      );
      await tx`select * from att_decide_fix(${managerUser}, ${waiting!.fix_id}, true, null)`;
      const [day] = await tx<{ minutes: number; source: string }[]>`
        select (extract(epoch from clock_out - clock_in) / 60)::int as minutes, source
        from attendance_days where employee_id = ${rahul} and day = ${d}::date`;
      return { again, recordedOut: waiting!.recorded_out, own, silentReject, day };
    });
    expect(result.again).toBe('already_pending');
    expect(result.recordedOut).toBeNull();
    expect(result.own).toBe('own_request');
    expect(result.silentReject).toBe('note_required');
    expect(result.day).toEqual({ minutes: 555, source: 'fix' });
  });

  it("isn't for someone who isn't the person's manager or HR", async () => {
    const code = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const d = await missedDay(tx);
      const [asked] = await tx<{ fix_id: string }[]>`
        select fix_id from att_request_fix(${rahulUser}, ${d}::date, '09:30', '18:00', 'office', 'Oops')`;
      const fix_id = asked!.fix_id;
      const listed =
        await tx`select 1 from att_list_fix_approvals(${otherUser}) where fix_id = ${fix_id}`;
      const decided = await ruleOf(
        tx,
        (sp) => sp`select * from att_decide_fix(${otherUser}, ${fix_id}, true, null)`,
      );
      return { listed: listed.length, decided };
    });
    expect(code.listed).toBe(0);
    expect(code.decided).toMatch(/Not allowed/);
  });

  it('refuses a future day, a day too long ago, and clock-out before clock-in', async () => {
    const rules = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const fix = (offset: number, from: string, to: string) =>
        ruleOf(
          tx,
          (sp) =>
            sp`select * from att_request_fix(${rahulUser}, att_local_today() + ${offset}::int, ${from}::time, ${to}::time, 'office', 'Why')`,
        );
      return [
        await fix(1, '09:00', '18:00'),
        await fix(-61, '09:00', '18:00'),
        await fix(-3, '18:00', '09:00'),
      ];
    });
    expect(rules).toEqual(['day_in_future', 'too_old', 'times_invalid']);
  });

  it('can be withdrawn while pending, then asked again', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const d = await missedDay(tx);
      const [asked] = await tx<{ fix_id: string }[]>`
        select fix_id from att_request_fix(${rahulUser}, ${d}::date, '09:30', '18:00', 'office', 'Oops')`;
      const fix_id = asked!.fix_id;
      await tx`select att_cancel_fix(${rahulUser}, ${fix_id})`;
      const again = await ruleOf(
        tx,
        (sp) =>
          sp`select * from att_request_fix(${rahulUser}, ${d}::date, '09:30', '18:10', 'office', 'Right times')`,
      );
      const mine = await tx<
        { status: string }[]
      >`select status from att_list_my_fixes(${rahulUser})`;
      return { again, mine: mine.map((m) => m.status) };
    });
    expect(result.again).toBe('ok');
    expect(result.mine).toEqual(['pending']);
  });

  it('keeps its helpers internal', async () => {
    await expect(inRollback(app, (tx) => tx`select att_local_today()`)).rejects.toMatchObject({
      code: '42501',
    });
    await expect(
      inRollback(app, (tx) => tx`select att_require_worker(${rahulUser})`),
    ).rejects.toMatchObject({
      code: '42501',
    });
  });
});

describe('team and report', () => {
  it("shows a manager their direct reports' day, and nobody else's", async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      await tx`select * from att_clock_in(${rahulUser}, 'remote')`;
      const mine = await tx<{ employee_id: string; kind: string; mode: string }[]>`
        select employee_id, kind, mode from att_team_today(${managerUser})`;
      const rahulsTeam = await tx`select 1 from att_team_today(${rahulUser})`;
      return { mine, rahulsTeam: rahulsTeam.length };
    });
    expect(result.mine.find((r) => r.employee_id === rahul)).toMatchObject({
      kind: 'open',
      mode: 'remote',
    });
    expect(result.rahulsTeam).toBe(0);
  });

  it('counts each kind of day for HR, and only for HR', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [week] = await tx<{ monday: string; month: string }[]>`
        select (m + ((8 - extract(isodow from m)::int) % 7))::text as monday, m::text as month
        from (select (date_trunc('month', att_local_today()) - interval '2 months')::date as m) x`;
      const { monday, month } = week!;
      await tx`insert into attendance_days (employee_id, day, clock_in, clock_out, mode)
               values (${rahul}, ${monday}::date, att_local_moment(${monday}::date, '09:00'),
                       att_local_moment(${monday}::date, '17:00'), 'remote'),
                      (${rahul}, ${monday}::date + 1, att_local_moment(${monday}::date + 1, '09:00'), null, 'office')`;
      await tx`insert into leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason, status)
               select ${rahul}, id, ${monday}::date + 2, ${monday}::date + 2, 1, 'Away', 'approved'
               from leave_types where code = 'casual'`;
      const hr = await userIdOf(PEOPLE.hr);
      const [row] = await tx<
        {
          worked: number;
          remote: number;
          office: number;
          missing: number;
          leave_days: number;
          total_minutes: number;
          absent: number;
          working_days: number;
        }[]
      >`select worked, remote, office, missing, leave_days, total_minutes, absent, working_days
        from att_report(${hr}, ${month}::date, null) where employee_id = ${rahul}`;
      const forbidden = await inRollback(
        app,
        (atx) => atx`select * from att_report(${rahulUser}, ${month}::date, null)`,
      ).then(
        () => 'ok',
        (e: { code: string }) => e.code,
      );
      return { row: row!, forbidden };
    });
    expect(result.row).toMatchObject({
      worked: 2,
      remote: 1,
      office: 1,
      missing: 1,
      leave_days: 1,
      total_minutes: 480,
    });
    // Every other working day of the month had nothing: absent, and expected.
    expect(result.row.working_days).toBe(
      result.row.worked + result.row.leave_days + result.row.absent,
    );
    expect(result.forbidden).toBe('AT403');
  });
});

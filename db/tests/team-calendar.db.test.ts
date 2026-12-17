import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let hr: string;
let aman: string;
let amanUser: string;
let kavya: string;
let meera: string;

/** Known reporting lines whatever the local database has seen: Aman → Kavya → Meera. */
const arrange = async (tx: postgres.TransactionSql) => {
  await tx`update employees set manager_id = ${kavya}, status = 'active', archived_at = null where id = ${aman}`;
  await tx`update employees set manager_id = ${meera}, status = 'active', archived_at = null where id = ${kavya}`;
};

beforeAll(async () => {
  [hr, aman, kavya, meera] = await Promise.all([
    userIdOf(PEOPLE.hr),
    employeeIdOf('LUM018'),
    employeeIdOf('LUM003'),
    employeeIdOf('LUM001'),
  ]);
  const [row] = await owner<
    { user_id: string }[]
  >`select user_id from employees where id = ${aman}`;
  amanUser = row!.user_id;
});

afterAll(closeAll);

describe('team calendar', () => {
  it("shows you, your manager and your teammates, with each one's leave that month", async () => {
    const rows = await inRollback(owner, async (tx) => {
      await arrange(tx);
      await tx`
        insert into leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason, status)
        select ${kavya}, id, '2027-03-08', '2027-03-09', 2, 'Trip', 'pending'
        from leave_types where code = 'casual'`;
      return tx<
        { employee_id: string; relation: string; leaves: { status: string; start: string }[] }[]
      >`
        select employee_id, relation, leaves
        from leave_team_calendar(${amanUser}, '2027-03-01', '2027-03-31', null)`;
    });
    const byId = new Map(rows.map((r) => [r.employee_id, r]));
    expect(rows[0]).toMatchObject({ employee_id: aman, relation: 'me' });
    expect(byId.get(kavya)).toMatchObject({
      relation: 'manager',
      leaves: [{ status: 'pending', start: '2027-03-08' }],
    });
    expect(rows.filter((r) => r.relation === 'teammate').length).toBeGreaterThan(0);
    // Meera is two levels up: not on Aman's team calendar.
    expect(byId.has(meera)).toBe(false);
  });

  it('lets HR see a whole department, and nobody else', async () => {
    const [dept] = await owner<{ department_id: string }[]>`
      select department_id from employees where id = ${aman}`;
    const hrRows = await inRollback(
      app,
      (tx) => tx`
        select employee_id from leave_team_calendar(
          ${hr}, '2027-03-01', '2027-03-31', ${dept!.department_id})`,
    );
    expect(hrRows.length).toBeGreaterThan(0);
    await expect(
      inRollback(
        app,
        (tx) => tx`
          select employee_id from leave_team_calendar(
            ${amanUser}, '2027-03-01', '2027-03-31', ${dept!.department_id})`,
      ),
    ).rejects.toMatchObject({ code: 'AT403' });
    const picks = await app`select id from leave_calendar_departments(${amanUser})`;
    expect(picks).toHaveLength(0);
  });
});

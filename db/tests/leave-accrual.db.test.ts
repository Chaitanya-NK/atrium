import type postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner } from './db.helpers';

/**
 * A person of our own, so nothing depends on the demo data or on when the migration ran:
 * accrual starts 1 Jan 2027 here, and last year's balances are what the test sets.
 */
const arrange = async (
  tx: postgres.TransactionSql,
  { joined = '2024-06-01', status = 'active' }: { joined?: string; status?: string } = {},
) => {
  await tx`update leave_policy set accrual_start = '2027-01-01'`;
  const [user] = await tx<{ id: string }[]>`
    insert into users (email, name, status) values ('accrual.test@lumen.example', 'Accrual Test', 'active')
    returning id`;
  const [emp] = await tx<{ id: string }[]>`
    insert into employees (user_id, emp_code, title, department_id, location_id, join_date, status)
    select ${user!.id}, 'TST990', 'Tester', d.id, l.id, ${joined}, ${status}::employment_status
    from departments d, locations l order by d.name, l.name limit 1
    returning id`;
  // 2026: 15 earned granted, 3 used → 12 unused, so the cap of 10 applies. Joiners have no 2026.
  if (joined >= '2027-01-01') return emp!.id;
  await tx`
    insert into leave_balances (employee_id, leave_type_id, year, accrued, used)
    select ${emp!.id}, lt.id, 2026, lt.yearly_quota, case lt.code when 'earned' then 3 else 0 end
    from leave_types lt where lt.code in ('casual', 'earned', 'sick')`;
  return emp!.id;
};

const balances = (tx: postgres.TransactionSql, id: string, year: number) =>
  tx<{ code: string; accrued: string }[]>`
    select lt.code, b.accrued::text from leave_balances b join leave_types lt on lt.id = b.leave_type_id
    where b.employee_id = ${id} and b.year = ${year} and b.accrued > 0 order by lt.code`;

const run = (tx: postgres.TransactionSql, today: string, id: string) =>
  tx<{ leave_type: string; kind: string; period: string; days: string }[]>`
    select leave_type, kind, period, days::text from job_run_leave_accrual(${today})
    where employee_id = ${id} order by leave_type, kind, period`;

afterAll(closeAll);

describe('leave accrual', () => {
  it('in January: a month of casual and earned, the yearly sick grant, and earned carried over', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await arrange(tx);
      return { credits: await run(tx, '2027-01-10', id), again: await run(tx, '2027-01-25', id) };
    });
    expect(result.credits).toEqual([
      { leave_type: 'casual', kind: 'monthly', period: '2027-01-01', days: '1.00' },
      { leave_type: 'earned', kind: 'carry_forward', period: '2027-01-01', days: '10.00' },
      { leave_type: 'earned', kind: 'monthly', period: '2027-01-01', days: '1.25' },
      { leave_type: 'sick', kind: 'yearly', period: '2027-01-01', days: '8.00' },
    ]);
    expect(result.again).toEqual([]);
  });

  it('catches up missed months, and never grants the year twice', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await arrange(tx);
      await run(tx, '2027-01-10', id);
      await run(tx, '2027-03-02', id);
      return balances(tx, id, 2027);
    });
    expect(result).toEqual([
      { code: 'casual', accrued: '3.00' },
      { code: 'earned', accrued: '13.75' },
      { code: 'sick', accrued: '8.00' },
    ]);
  });

  it('prorates joiners: after the 15th, they start the next month', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await arrange(tx, { joined: '2027-07-20' });
      return {
        july: await run(tx, '2027-07-25', id),
        august: await run(tx, '2027-08-03', id),
      };
    });
    expect(result.july).toEqual([]);
    // Five months left (Aug-Dec): 8 x 5/12 = 3.33, rounded down to the half day.
    expect(result.august).toEqual([
      { leave_type: 'casual', kind: 'monthly', period: '2027-08-01', days: '1.00' },
      { leave_type: 'earned', kind: 'monthly', period: '2027-08-01', days: '1.25' },
      { leave_type: 'sick', kind: 'yearly', period: '2027-08-01', days: '3.00' },
    ]);
  });

  it('gives nothing to people who have left, and nothing before the policy starts', async () => {
    const result = await inRollback(owner, async (tx) => {
      const exited = await arrange(tx, { status: 'exited' });
      return {
        exited: await run(tx, '2027-02-01', exited),
        before: await tx`select employee_id from job_run_leave_accrual('2026-12-20')`,
      };
    });
    expect(result.exited).toEqual([]);
    expect(result.before).toEqual([]);
  });
});

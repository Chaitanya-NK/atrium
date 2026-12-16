import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let hr: string;
let employee: string;
// Each test first sets the line it needs: Aman (LUM018) → Kavya (LUM003) → Meera (LUM001).
let aman: string;
let kavya: string;
let meera: string;
let arjun: string;

interface Job {
  title: string;
  department_id: string;
  location_id: string;
  manager_id: string | null;
  join_date: string;
  emp_code: string;
  birth_date: string | null;
}

const jobOf = async (tx: postgres.TransactionSql, id: string): Promise<Job> => {
  const [row] = await tx<Job[]>`
    select title, department_id, location_id, manager_id, join_date::text, emp_code,
           birth_date::text
    from employees where id = ${id}`;
  return row!;
};

/** hr_update_job with the person's current values, except the ones the test changes. */
const update = async (tx: postgres.TransactionSql, id: string, changes: Partial<Job> = {}) => {
  const job = { ...(await jobOf(tx, id)), ...changes };
  return tx`
    select changed from hr_update_job(
      ${hr}, ${id}, ${job.title}, ${job.department_id}, ${job.location_id}, ${job.manager_id},
      ${job.join_date}, ${job.emp_code}, ${job.birth_date})`;
};

/** Known starting values, whatever edits the local database has seen. Rolled back after each test. */
const arrange = async (tx: postgres.TransactionSql) => {
  await tx`
    update employees set
      title = 'Product Designer',
      department_id = (select id from departments where name = 'Design'),
      manager_id = ${kavya},
      emp_code = 'LUM018'
    where id = ${aman}`;
  await tx`update employees set manager_id = ${meera} where id = ${kavya}`;
  await tx`update employees set manager_id = null where id = ${meera}`;
};

const ruleOf = (tx: postgres.TransactionSql, call: (sp: postgres.TransactionSql) => unknown) =>
  tx
    .savepoint((sp) => call(sp) as Promise<unknown>)
    .then(
      () => 'accepted',
      (error: { message: string }) => error.message,
    );

beforeAll(async () => {
  [hr, employee, aman, kavya, meera, arjun] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
    employeeIdOf('LUM018'),
    employeeIdOf('LUM003'),
    employeeIdOf('LUM001'),
    employeeIdOf('LUM002'),
  ]);
});

afterAll(closeAll);

describe('editing job details', () => {
  it('saves only real changes and logs each one with the value before and after', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const unchanged = await update(tx, aman);
      const [design] = await tx<
        { id: string }[]
      >`select id from departments where name = 'Engineering'`;
      const changed = await update(tx, aman, {
        title: ' Senior Product Designer ',
        department_id: design!.id,
        manager_id: arjun,
        emp_code: 'lum018',
      });
      return {
        unchanged,
        changed,
        audit: await tx`
          select details from audit_log
          where action = 'employee.job_updated' and entity_id = ${aman}
          order by id desc limit 1`,
        job: await jobOf(tx, aman),
      };
    });
    expect(result.unchanged).toEqual([{ changed: 0 }]);
    expect(result.changed).toEqual([{ changed: 3 }]);
    expect(result.job.title).toBe('Senior Product Designer');
    expect(result.audit[0]!.details).toEqual({
      changes: [
        { field: 'title', from: 'Product Designer', to: 'Senior Product Designer' },
        { field: 'department', from: 'Design', to: 'Engineering' },
        { field: 'manager', from: 'Kavya Menon', to: 'Arjun Rao' },
      ],
    });
  });

  it('refuses a manager loop, self-management and a taken ID', async () => {
    const rules = await inRollback(owner, async (tx) => {
      await arrange(tx);
      return {
        // Kavya manages Aman, so Kavya can't report to Aman.
        cycle: await ruleOf(tx, (sp) => update(sp, kavya, { manager_id: aman })),
        // Further up the line too: Meera is above Aman.
        deepCycle: await ruleOf(tx, (sp) => update(sp, meera, { manager_id: aman })),
        self: await ruleOf(tx, (sp) => update(sp, aman, { manager_id: aman })),
        code: await ruleOf(tx, (sp) => update(sp, aman, { emp_code: 'LUM003' })),
        birthday: await ruleOf(tx, (sp) => update(sp, aman, { birth_date: '2999-01-01' })),
      };
    });
    expect(rules).toEqual({
      cycle: 'manager_cycle',
      deepCycle: 'manager_cycle',
      self: 'manager_self',
      code: 'emp_code_taken',
      birthday: 'birth_date_invalid',
    });
  });

  it('shows HR the person, their account and who reports to them', async () => {
    const [row] = await inRollback(owner, async (tx) => {
      await arrange(tx);
      return tx`
        select name, stage, manager_name, roles, direct_reports
        from hr_get_employee(${hr}, ${kavya})`;
    });
    expect(row).toMatchObject({ name: 'Kavya Menon', stage: 'active', manager_name: 'Meera Iyer' });
    expect(row!.roles).toContain('manager');
    expect(row!.direct_reports).toContainEqual({ id: aman, name: 'Aman Malhotra' });
  });

  it("is refused for someone who isn't HR or admin", async () => {
    // The app login can't read the table, so the current values come from the owner.
    const job = await inRollback(owner, (tx) => jobOf(tx, aman));
    await expect(
      inRollback(
        app,
        (tx) => tx`
          select changed from hr_update_job(
            ${employee}, ${aman}, ${job.title}, ${job.department_id}, ${job.location_id},
            ${job.manager_id}, ${job.join_date}, ${job.emp_code}, ${job.birth_date})`,
      ),
    ).rejects.toMatchObject({ code: 'AT403' });
  });
});

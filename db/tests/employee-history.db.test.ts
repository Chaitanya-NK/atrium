import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let admin: string;
let hr: string;
let employee: string;

beforeAll(async () => {
  [admin, hr, employee] = await Promise.all([
    userIdOf(PEOPLE.admin),
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
  ]);
});

afterAll(closeAll);

describe('employee history', () => {
  it("tells a person's story, newest first, with values before and after", async () => {
    const rows = await inRollback(owner, async (tx) => {
      const [ids] = await tx<{ design: string; bengaluru: string; kavya: string }[]>`
        select (select id from departments where name = 'Design') as design,
               (select id from locations where name = 'Bengaluru') as bengaluru,
               (select id from employees where emp_code = 'LUM003') as kavya`;
      const [created] = await tx<{ employee_id: string }[]>`
        select employee_id from hr_create_employee(
          ${hr}, 'Sanjay History', 'sanjay.history@lumen.example', 'Product Designer',
          ${ids!.design}, ${ids!.bengaluru}, null, '2026-01-05', 'TST950', '{}', 'history-invite', 7)`;
      const id = created!.employee_id;
      const [user] = await tx<{ id: string }[]>`
        select id from users where email = 'sanjay.history@lumen.example'`;

      // Each step gets its own moment, so newest-first is unambiguous.
      const tick = () => tx`update audit_log set created_at = created_at - interval '1 minute'`;
      await tick();
      await tx`select from auth_accept_invite('history-invite', 'hash')`;
      await tick();
      await tx`select from access_set_roles(${admin}, ${user!.id}, ${['employee', 'manager']})`;
      await tick();
      await tx`
        select from hr_update_job(${hr}, ${id}, 'Senior Product Designer', ${ids!.design},
          ${ids!.bengaluru}, null, '2026-01-05', 'TST950', null)`;
      await tick();
      await tx`
        select from hr_schedule_offboarding(${hr}, ${id}, '2026-12-31', 'resigned', null, null,
          '2026-12-16')`;
      await tick();
      await tx`select hr_cancel_offboarding(${hr}, ${id})`;
      // Their own profile edit: on their profile, not in HR's history.
      await tx`select profile_update_section(${user!.id}, 'about', '{"about_md": "Hi!"}')`;

      return tx<
        { action: string; actor_name: string; details: { changes?: unknown[] }; total: string }[]
      >`
        select action, actor_name, details, total from hr_list_employee_history(${hr}, ${id})`;
    });

    expect(rows.map((r) => r.action)).toEqual([
      'employee.offboarding_cancelled',
      'employee.offboarding_scheduled',
      'employee.job_updated',
      'roles.changed',
      'auth.invite_accepted',
      'employee.invite_sent',
      'employee.created',
    ]);
    expect(Number(rows[0]!.total)).toBe(7);
    expect(rows[2]!.details.changes).toEqual([
      { field: 'title', from: 'Product Designer', to: 'Senior Product Designer' },
    ]);
    expect(rows[3]!.actor_name).toBe('Chaitanya');
  });

  it("is HR's alone", async () => {
    const kavya = await employeeIdOf('LUM003');
    await expect(
      inRollback(
        app,
        (tx) => tx`
          select * from hr_list_employee_history(${employee}, ${kavya})`,
      ),
    ).rejects.toMatchObject({ code: 'AT403' });
  });
});

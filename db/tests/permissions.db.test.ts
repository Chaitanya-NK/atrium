import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const FORBIDDEN = { code: 'AT403' };
const rule = (name: string) => ({ code: 'AT422', message: name });

let admin: string;
let hr: string;
let manager: string;
let employee: string;

beforeAll(async () => {
  [admin, hr, manager, employee] = await Promise.all([
    userIdOf(PEOPLE.admin),
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.manager),
    userIdOf(PEOPLE.employee),
  ]);
});

afterAll(closeAll);

describe('the app login', () => {
  it('cannot read tables directly, only call functions', async () => {
    await expect(app`select * from users limit 1`).rejects.toMatchObject({ code: '42501' });
  });
});

describe('announcements in Moments', () => {
  const post = (actor: string) =>
    inRollback(
      app,
      (tx) =>
        tx`select * from moment_create(${actor}, 'announcement', 'Hello all', '{}', '{}', null, null)`,
    );

  it('are refused for an ordinary employee', async () => {
    await expect(post(employee)).rejects.toMatchObject(FORBIDDEN);
  });

  // They have their own page now: Moments takes them from nobody.
  it('are refused for HR too', async () => {
    await expect(post(hr)).rejects.toMatchObject(FORBIDDEN);
  });
});

describe('moments', () => {
  it("an employee can't delete someone else's post", async () => {
    const [launch] = await owner<
      { id: string }[]
    >`select id from moments where body like 'Shipped%'`;
    await expect(
      inRollback(app, (tx) => tx`select moment_delete(${employee}, ${launch!.id})`),
    ).rejects.toMatchObject(FORBIDDEN);
  });

  it("can't wish someone who isn't celebrating today", async () => {
    const notCelebrating = await employeeIdOf('LUM020');
    await expect(
      inRollback(
        app,
        (tx) =>
          tx`select * from celebration_toggle_wish(${manager}, ${notCelebrating}, 'birthday', current_date)`,
      ),
    ).rejects.toMatchObject(rule('not_celebrating'));
  });
});

describe('roles & access', () => {
  const listPeople = (actor: string) =>
    inRollback(app, (tx) => tx`select * from access_list_people(${actor}, null)`);
  const setRoles = (actor: string, target: string, roles: string[]) =>
    inRollback(app, (tx) => tx`select * from access_set_roles(${actor}, ${target}, ${roles})`);

  it('an employee cannot even list roles', async () => {
    await expect(listPeople(employee)).rejects.toMatchObject(FORBIDDEN);
  });

  it('HR can list roles but not change them', async () => {
    expect((await listPeople(hr)).length).toBeGreaterThan(0);
    await expect(setRoles(hr, employee, ['employee', 'it'])).rejects.toMatchObject(FORBIDDEN);
  });

  it('an admin cannot remove their own admin role', async () => {
    await expect(setRoles(admin, admin, ['employee', 'manager'])).rejects.toMatchObject(
      rule('own_admin'),
    );
  });

  it('everyone keeps the employee role', async () => {
    await expect(setRoles(admin, employee, ['it'])).rejects.toMatchObject(
      rule('employee_required'),
    );
  });

  it('the last admin can never be removed, even by another role that may assign', async () => {
    // Arrange inside one rolled-back transaction: give HR the assign permission, then let HR try.
    await expect(
      inRollback(owner, async (tx) => {
        await tx`
          insert into role_permissions (role_id, permission_id, scope)
          select r.id, p.id, 'all' from roles r, permissions p
          where r.key = 'hr' and p.key = 'access.role.assign'`;
        return tx`select * from access_set_roles(${hr}, ${admin}, ${['employee', 'manager']})`;
      }),
    ).rejects.toMatchObject(rule('last_admin'));
  });

  it('a real change is written to the audit log', async () => {
    const audited = await inRollback(app, async (tx) => {
      await tx`select * from access_set_roles(${admin}, ${employee}, ${['employee', 'it']})`;
      return tx`select count(*)::int as n from access_list_activity(${admin})`;
    });
    expect(audited[0]?.n).toBeGreaterThan(0);
  });
});

import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const TODAY = '2027-03-10'; // a Wednesday, no holiday in the seed

let arjunUser: string;
let arjun: string;
let neha: string;
let aditya: string;
let meera: string;

/** Known lines whatever the local database has seen: Aditya → Neha → Arjun → Meera. */
const arrange = async (tx: postgres.TransactionSql) => {
  for (const [id, manager] of [
    [aditya, neha],
    [neha, arjun],
    [arjun, meera],
  ] as const) {
    await tx`
      update employees set manager_id = ${manager}, status = 'active', archived_at = null,
                           join_date = '2024-01-01'
      where id = ${id}`;
  }
};

const takeLeave = (
  tx: postgres.TransactionSql,
  who: string,
  from: string,
  to: string,
  status = 'approved',
) => tx`
  insert into leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason, status)
  select ${who}, id, ${from}, ${to}, 1, 'Away', ${status}::leave_request_status
  from leave_types where code = 'casual'`;

beforeAll(async () => {
  [arjunUser, arjun, neha, aditya, meera] = await Promise.all([
    userIdOf(PEOPLE.manager),
    employeeIdOf('LUM002'),
    employeeIdOf('LUM009'),
    employeeIdOf('LUM010'),
    employeeIdOf('LUM001'),
  ]);
});

afterAll(closeAll);

describe('org chart', () => {
  it("lists everyone who works here today, with their manager, and nobody who left or hasn't started", async () => {
    const rows = await inRollback(owner, async (tx) => {
      await arrange(tx);
      await tx`update employees set status = 'exited' where id = ${aditya}`;
      await tx`update employees set join_date = '2027-04-01' where id = ${neha}`;
      return tx<{ employee_id: string; manager_id: string | null }[]>`
        select employee_id, manager_id from org_list_chart(${arjunUser}, ${TODAY})`;
    });
    const ids = new Set(rows.map((r) => r.employee_id));
    expect(ids.has(aditya)).toBe(false);
    expect(ids.has(neha)).toBe(false);
    expect(rows.find((r) => r.employee_id === arjun)?.manager_id).toBe(meera);
  });

  it('says who is on leave today and until when, and that a holiday beats leave', async () => {
    const rows = await inRollback(owner, async (tx) => {
      await arrange(tx);
      await takeLeave(tx, neha, '2027-03-09', '2027-03-12');
      await takeLeave(tx, aditya, '2027-03-10', '2027-03-10', 'pending');
      await takeLeave(tx, arjun, '2027-03-10', '2027-03-10');
      // A holiday at an office of Arjun's own, so nobody else gets it.
      const [office] = await tx<{ id: string }[]>`
        insert into locations (name) values ('Test office') returning id`;
      await tx`update employees set location_id = ${office!.id} where id = ${arjun}`;
      await tx`insert into holidays (location_id, date, name) values (${office!.id}, ${TODAY}, 'Test day')`;
      return tx<
        {
          employee_id: string;
          today: string;
          today_label: string | null;
          leave_until: string | null;
        }[]
      >`
        select employee_id, today, today_label, leave_until from org_list_chart(${arjunUser}, ${TODAY})`;
    });
    const byId = new Map(rows.map((r) => [r.employee_id, r]));
    expect(byId.get(neha)).toMatchObject({ today: 'leave', leave_until: '2027-03-12' });
    // Pending leave isn't leave yet.
    expect(byId.get(aditya)).toMatchObject({ today: 'working', leave_until: null });
    expect(byId.get(arjun)).toMatchObject({
      today: 'holiday',
      today_label: 'Test day',
      leave_until: null,
    });
  });

  it("keeps org_today internal: the app can't call it", async () => {
    await expect(
      inRollback(app, (tx) => tx`select * from org_today(${arjun}, null, ${TODAY})`),
    ).rejects.toMatchObject({ code: '42501' });
  });
});

describe('my team', () => {
  it('lists direct reports, or everyone below, with balances only where the viewer may see them', async () => {
    const [direct, everyone] = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const q = (all: boolean) =>
        tx<
          { employee_id: string; depth: number; balances: unknown[] | null; manager_name: string }[]
        >`select employee_id, depth, balances, manager_name from org_my_team(${arjunUser}, ${TODAY}, ${all})`;
      return [await q(false), await q(true)];
    });
    expect(direct.map((r) => r.employee_id)).toContain(neha);
    expect(direct.every((r) => r.depth === 1)).toBe(true);
    expect(direct.map((r) => r.employee_id)).not.toContain(aditya);

    const adityaRow = everyone.find((r) => r.employee_id === aditya);
    expect(adityaRow).toMatchObject({ depth: 2 });
    // A manager reads balances of direct reports only.
    expect(adityaRow?.balances).toBeNull();
    expect(everyone.find((r) => r.employee_id === neha)?.balances).not.toBeNull();
  });

  it('shows the next leave that has not started yet, pending or approved', async () => {
    const rows = await inRollback(owner, async (tx) => {
      await arrange(tx);
      await takeLeave(tx, neha, '2027-03-10', '2027-03-10'); // today: not "next"
      await takeLeave(tx, neha, '2027-04-05', '2027-04-06');
      await takeLeave(tx, neha, '2027-03-20', '2027-03-20', 'pending');
      await takeLeave(tx, neha, '2027-03-15', '2027-03-15', 'rejected');
      return tx<{ employee_id: string; next_leave: { start: string; status: string } | null }[]>`
        select employee_id, next_leave from org_my_team(${arjunUser}, ${TODAY}, false)`;
    });
    expect(rows.find((r) => r.employee_id === neha)?.next_leave).toMatchObject({
      start: '2027-03-20',
      status: 'pending',
    });
  });

  it('stops at a loop in the reporting lines instead of running forever', async () => {
    const rows = await inRollback(owner, async (tx) => {
      await arrange(tx);
      await tx`update employees set manager_id = ${aditya} where id = ${arjun}`;
      return tx<{ employee_id: string }[]>`
        select employee_id from org_my_team(${arjunUser}, ${TODAY}, true)`;
    });
    const ids = rows.map((r) => r.employee_id);
    expect(ids).toContain(aditya);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

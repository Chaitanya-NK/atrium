import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const TODAY = '2027-03-10';

let hr: string;
let rahulUser: string;
let neha: string;
let aditya: string;
let rahul: string;
let engineering: string;

/** Two known teams whatever the local database has seen: Alpha (Neha leads, Aditya) and Beta (Rahul). */
const arrange = async (tx: postgres.TransactionSql) => {
  await tx`update employees set team_id = null where team_id is not null`;
  for (const id of [neha, aditya, rahul]) {
    await tx`update employees set status = 'active', archived_at = null, join_date = '2024-01-01'
             where id = ${id}`;
  }
  const [alpha] = await tx<{ id: string }[]>`
    insert into teams (name, department_id) values ('Alpha test', ${engineering}) returning id`;
  const [beta] = await tx<{ id: string }[]>`
    insert into teams (name, department_id) values ('Beta test', ${engineering}) returning id`;
  await tx`update employees set team_id = ${alpha!.id} where id in (${neha}, ${aditya})`;
  await tx`update employees set team_id = ${beta!.id} where id = ${rahul}`;
  await tx`update teams set lead_id = ${neha} where id = ${alpha!.id}`;
  return { alpha: alpha!.id, beta: beta!.id };
};

const teamOf = async (tx: postgres.TransactionSql, id: string) => {
  const [row] = await tx<
    { team_id: string | null }[]
  >`select team_id from employees where id = ${id}`;
  return row!.team_id;
};

beforeAll(async () => {
  [hr, rahulUser, neha, aditya, rahul] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
    employeeIdOf('LUM009'),
    employeeIdOf('LUM010'),
    employeeIdOf('LUM014'),
  ]);
  const [dept] = await owner<{ department_id: string }[]>`
    select department_id from employees where id = ${neha}`;
  engineering = dept!.department_id;
});

afterAll(closeAll);

describe('teams', () => {
  it('lists teams with their lead, size and first faces, lead first', async () => {
    const rows = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      return tx<
        { id: string; lead: { id: string }; member_count: number; faces: { id: string }[] }[]
      >`
        select id, lead, member_count, faces from team_list(${hr}, ${TODAY}) where id = ${alpha}`;
    });
    expect(rows[0]).toMatchObject({ lead: { id: neha }, member_count: 2 });
    expect(rows[0]!.faces[0]!.id).toBe(neha);
  });

  it('creates a team with a lead from another team: the lead moves, and History says so', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      const [saved] = await tx<{ team_id: string }[]>`
        select team_id from team_save(${hr}, null, '  Gamma test ', ${engineering}, ${neha}, '')`;
      const gamma = saved!.team_id;
      const [alphaRow] = await tx<
        { lead_id: string | null }[]
      >`select lead_id from teams where id = ${alpha}`;
      const [gammaRow] = await tx<{ name: string; lead_id: string; description: string | null }[]>`
        select name, lead_id, description from teams where id = ${gamma}`;
      const history = await tx<
        { details: { changes: { field: string; from: string; to: string }[] } }[]
      >`
        select details from audit_log where entity = 'employee' and entity_id = ${neha}
        order by id desc limit 1`;
      return {
        gamma,
        alphaLead: alphaRow!.lead_id,
        gammaRow,
        nehaTeam: await teamOf(tx, neha),
        history,
      };
    });
    expect(result.gammaRow).toEqual({ name: 'Gamma test', lead_id: neha, description: null });
    expect(result.nehaTeam).toBe(result.gamma);
    // She led Alpha: Alpha has no lead now.
    expect(result.alphaLead).toBeNull();
    expect(result.history[0]!.details.changes).toEqual([
      { field: 'team', from: 'Alpha test', to: 'Gamma test' },
    ]);
  });

  it('refuses a name another team has, whatever the case', async () => {
    await expect(
      inRollback(owner, async (tx) => {
        await arrange(tx);
        await tx`select * from team_save(${hr}, null, 'ALPHA TEST', ${engineering}, null, null)`;
      }),
    ).rejects.toMatchObject({ code: 'AT422', message: 'name_taken' });
  });

  it('moves people in and counts only real moves; null takes them out', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { alpha, beta } = await arrange(tx);
      const [first] = await tx<{ moved: number }[]>`
        select moved from team_set_members(${hr}, ${beta}, ${[aditya, rahul]}::uuid[])`;
      const adityaTeam = await teamOf(tx, aditya);
      const [out] = await tx<{ moved: number }[]>`
        select moved from team_set_members(${hr}, null, ${[aditya]}::uuid[])`;
      return {
        alpha,
        beta,
        first: first!.moved,
        adityaTeam,
        out: out!.moved,
        after: await teamOf(tx, aditya),
      };
    });
    expect(result.first).toBe(1); // Rahul was in Beta already
    expect(result.adityaTeam).toBe(result.beta);
    expect(result.out).toBe(1);
    expect(result.after).toBeNull();
  });

  it('deletes a team and leaves its people without one', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      await tx`select team_delete(${hr}, ${alpha})`;
      const [gone] = await tx<
        { n: number }[]
      >`select count(*)::int as n from teams where id = ${alpha}`;
      return { gone: gone!.n, neha: await teamOf(tx, neha), aditya: await teamOf(tx, aditya) };
    });
    expect(result).toEqual({ gone: 0, neha: null, aditya: null });
  });

  it('takes a leaver out of their team, and their team loses its lead', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      await tx`update employees set status = 'notice_period', last_working_day = '2027-03-09',
                                    exit_reason = 'resigned' where id = ${neha}`;
      await tx`select hr_finish_exit(${neha}, ${hr})`;
      const [team] = await tx<
        { lead_id: string | null }[]
      >`select lead_id from teams where id = ${alpha}`;
      return { lead: team!.lead_id, team: await teamOf(tx, neha) };
    });
    expect(result).toEqual({ lead: null, team: null });
  });

  it('lets only HR and admins change teams, and keeps the helper internal', async () => {
    await expect(
      inRollback(
        app,
        (tx) => tx`select * from team_save(${rahulUser}, null, 'Mine', ${engineering}, null, null)`,
      ),
    ).rejects.toMatchObject({ code: 'AT403' });
    await expect(
      inRollback(app, (tx) => tx`select * from team_list_candidates(${rahulUser})`),
    ).rejects.toMatchObject({ code: 'AT403' });
    await expect(
      inRollback(app, (tx) => tx`select team_move(${hr}, ${rahul}, null)`),
    ).rejects.toMatchObject({ code: '42501' });
    // Everyone can read teams.
    const rows = await inRollback(
      app,
      (tx) => tx`select id from team_list(${rahulUser}, ${TODAY})`,
    );
    expect(Array.isArray(rows)).toBe(true);
  });
});

import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app, closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const TODAY = '2027-03-10';

let hrUser: string;
let managerUser: string;
let rahulUser: string;
let nehaUser: string;
let neha: string;
let aditya: string;
let rahul: string;
let ishita: string;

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

/**
 * Known projects whatever the local database has seen: Alpha (active, Neha leads at 40%,
 * Rahul 70%) and Beta (planning, Rahul 50%). Rahul's week is 120%.
 */
const arrange = async (tx: postgres.TransactionSql) => {
  await tx`delete from timesheet_entries where project_id is not null`;
  await tx`delete from projects`;
  for (const id of [neha, aditya, rahul, ishita]) {
    await tx`update employees set status = 'active', archived_at = null where id = ${id}`;
  }
  const [alpha] = await tx<{ id: string }[]>`
    insert into projects (code, name, status, lead_id, start_date, end_date)
    values ('ALP', 'Alpha test', 'active', ${neha}, '2027-01-01', '2027-06-30') returning id`;
  const [beta] = await tx<{ id: string }[]>`
    insert into projects (code, name, status, lead_id, start_date)
    values ('BET', 'Beta test', 'planning', ${ishita}, '2027-04-01') returning id`;
  await tx`
    insert into project_members (project_id, employee_id, role, allocation, joined_on) values
      (${alpha!.id}, ${neha}, 'Project lead', 40, '2027-01-01'),
      (${alpha!.id}, ${rahul}, 'Frontend', 70, '2027-01-01'),
      (${beta!.id}, ${ishita}, 'Project lead', 30, '2027-04-01'),
      (${beta!.id}, ${rahul}, 'Frontend', 50, '2027-04-01')`;
  return { alpha: alpha!.id, beta: beta!.id };
};

/** project_allocation isn't for the app login, so tests read it as the owner. */
const weekOf = async (tx: postgres.TransactionSql, id: string) => {
  const [row] = await tx<{ total: number }[]>`select project_allocation(${id}) as total`;
  return row!.total;
};

const save = (
  sp: postgres.TransactionSql,
  actor: string,
  id: string | null,
  fields: Partial<{
    code: string;
    name: string;
    client: string | null;
    billable: boolean;
    lead: string | null;
    leadAllocation: number | null;
    start: string;
    end: string | null;
    status: string;
  }> = {},
) => {
  const f = {
    code: 'GAM',
    name: 'Gamma test',
    client: null,
    billable: false,
    lead: aditya,
    leadAllocation: 50,
    start: '2027-03-01',
    end: '2027-09-30',
    status: 'active',
    ...fields,
  };
  return sp<{ project_id: string }[]>`
    select project_id from project_save(${actor}, ${id}, ${f.code}, ${f.name}, 'About it',
      ${f.client}, ${f.billable}, ${f.status}::project_status, 'on_track', ${f.lead},
      ${f.leadAllocation}, ${f.start}, ${f.end})`;
};

beforeAll(async () => {
  [hrUser, managerUser, rahulUser, nehaUser, neha, aditya, rahul, ishita] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.manager),
    userIdOf(PEOPLE.employee),
    userIdOf('neha.gupta@lumen.example'),
    employeeIdOf('LUM009'),
    employeeIdOf('LUM010'),
    employeeIdOf('LUM014'),
    employeeIdOf('LUM013'),
  ]);
});

afterAll(closeAll);

describe('projects', () => {
  it('lists projects active first, with progress, faces lead first, and which are mine', async () => {
    const rows = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      await tx`insert into project_milestones (project_id, name, due_date, status, done_on) values
        (${alpha}, 'One', '2027-02-01', 'done', '2027-02-01'), (${alpha}, 'Two', '2027-05-01', 'upcoming', null)`;
      return tx<
        {
          code: string;
          milestones_done: number;
          milestones_total: number;
          member_count: number;
          faces: { id: string }[];
          is_mine: boolean;
        }[]
      >`select code, milestones_done, milestones_total, member_count, faces, is_mine
        from project_list(${rahulUser})`;
    });
    expect(rows.map((r) => r.code)).toEqual(['ALP', 'BET']);
    expect(rows[0]).toMatchObject({ milestones_done: 1, milestones_total: 2, member_count: 2 });
    expect(rows[0]!.faces[0]!.id).toBe(neha);
    expect(rows.every((r) => r.is_mine)).toBe(true);
  });

  it('shows each member their share here and across planning and active projects', async () => {
    const rows = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      return tx<
        { employee_id: string; is_lead: boolean; allocation: number; total_allocation: number }[]
      >`
        select employee_id, is_lead, allocation, total_allocation
        from project_list_members(${rahulUser}, ${alpha})`;
    });
    expect(rows[0]).toMatchObject({ employee_id: neha, is_lead: true });
    expect(rows.find((r) => r.employee_id === rahul)).toMatchObject({
      allocation: 70,
      total_allocation: 120,
    });
  });

  it("doesn't count on hold or completed projects in someone's week", async () => {
    const totals = await inRollback(owner, async (tx) => {
      const { beta } = await arrange(tx);
      const before = await weekOf(tx, rahul);
      await tx`update projects set status = 'on_hold' where id = ${beta}`;
      const onHold = await weekOf(tx, rahul);
      await tx`update projects set status = 'completed' where id = ${beta}`;
      return [before, onHold, await weekOf(tx, rahul)];
    });
    expect(totals).toEqual([120, 70, 70]);
  });

  it('lets a manager start a project: the lead joins it, and an employee is refused', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [row] = await save(tx, managerUser, null, { code: ' gam ' });
      const [project] = await tx<{ code: string; lead_id: string; created_by: string }[]>`
        select code, lead_id, created_by from projects where id = ${row!.project_id}`;
      const members = await tx<{ employee_id: string; role: string; allocation: number }[]>`
        select employee_id, role, allocation from project_members where project_id = ${row!.project_id}`;
      const refused = await ruleOf(tx, (sp) => save(sp, rahulUser, null, { code: 'DEL' }));
      return { project, members, refused, arjun: await employeeIdOf('LUM002') };
    });
    expect(result.project).toMatchObject({
      code: 'GAM',
      lead_id: aditya,
      created_by: result.arjun,
    });
    expect(result.members).toEqual([{ employee_id: aditya, role: 'Project lead', allocation: 50 }]);
    expect(result.refused).toContain('project.create');
  });

  it('checks the rules for a project', async () => {
    const rules = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const cases = [
        { code: 'A' },
        { code: 'ALP' },
        { name: 'alpha TEST' },
        { billable: true },
        { end: '2027-01-01' },
        { lead: null },
        { leadAllocation: 33 },
      ];
      const found: string[] = [];
      for (const fields of cases)
        found.push(await ruleOf(tx, (sp) => save(sp, hrUser, null, fields)));
      return found;
    });
    expect(rules).toEqual([
      'code_invalid',
      'code_taken',
      'name_taken',
      'billable_needs_client',
      'dates_invalid',
      'lead_required',
      'lead_allocation_invalid',
    ]);
  });

  it('lets the lead and HR change a project, but not another manager; the lead must be on it', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      const fields = { code: 'ALP', name: 'Alpha test', lead: neha, start: '2027-01-01' };
      const byLead = await ruleOf(tx, (sp) =>
        save(sp, nehaUser, alpha, { ...fields, client: 'Acme', billable: true }),
      );
      const byHr = await ruleOf(tx, (sp) =>
        save(sp, hrUser, alpha, { ...fields, client: 'Acme', billable: true, status: 'on_hold' }),
      );
      const byManager = await ruleOf(tx, (sp) => save(sp, managerUser, alpha, fields));
      const outsider = await ruleOf(tx, (sp) =>
        save(sp, hrUser, alpha, { ...fields, lead: aditya }),
      );
      const missing = await ruleOf(tx, (sp) =>
        save(sp, hrUser, '00000000-0000-0000-0000-000000000000', fields),
      );
      const [row] = await tx<{ client: string; billable: boolean; status: string }[]>`
        select client, billable, status from projects where id = ${alpha}`;
      return { byLead, byHr, byManager, outsider, missing, row };
    });
    expect(result).toMatchObject({
      byLead: 'ok',
      byHr: 'ok',
      outsider: 'lead_not_member',
      missing: 'not_found',
      row: { client: 'Acme', billable: true, status: 'on_hold' },
    });
    expect(result.byManager).toContain('project.edit');
  });

  it('adds people over a full week without refusing, and says their new total', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { alpha, beta } = await arrange(tx);
      const [added] = await tx<{ total_allocation: number }[]>`
        select total_allocation from project_member_save(${nehaUser}, ${alpha}, ${aditya}, 'Backend', 80, ${TODAY})`;
      const [changed] = await tx<{ total_allocation: number }[]>`
        select total_allocation from project_member_save(${nehaUser}, ${alpha}, ${rahul}, 'Frontend', 60, null)`;
      const odd = await ruleOf(
        tx,
        (sp) =>
          sp`select project_member_save(${nehaUser}, ${alpha}, ${ishita}, 'QA', 33, ${TODAY})`,
      );
      const notLead = await ruleOf(
        tx,
        (sp) => sp`select project_member_save(${nehaUser}, ${beta}, ${aditya}, 'QA', 20, ${TODAY})`,
      );
      return { added: added!.total_allocation, changed: changed!.total_allocation, odd, notLead };
    });
    expect(result).toMatchObject({ added: 80, changed: 110, odd: 'allocation_invalid' });
    expect(result.notLead).toContain('project.edit');
  });

  it('keeps someone who leaves in history, forgets someone who never started, and keeps the lead', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      await tx`select project_member_save(${nehaUser}, ${alpha}, ${aditya}, 'Backend', 20, '2027-04-01')`;
      await tx`select project_member_remove(${nehaUser}, ${alpha}, ${rahul}, ${TODAY})`;
      await tx`select project_member_remove(${nehaUser}, ${alpha}, ${aditya}, ${TODAY})`;
      const lead = await ruleOf(
        tx,
        (sp) => sp`select project_member_remove(${nehaUser}, ${alpha}, ${neha}, ${TODAY})`,
      );
      const again = await ruleOf(
        tx,
        (sp) => sp`select project_member_remove(${nehaUser}, ${alpha}, ${rahul}, ${TODAY})`,
      );
      const rows = await tx<{ employee_id: string; left_on: string | null }[]>`
        select employee_id, left_on::text from project_members where project_id = ${alpha} order by joined_on`;
      return { lead, again, rows, week: await weekOf(tx, rahul) };
    });
    expect(result.lead).toBe('lead_cannot_leave');
    expect(result.again).toBe('not_member');
    expect(result.rows).toHaveLength(2);
    expect(result.rows.find((r) => r.employee_id === rahul)?.left_on).toBe(TODAY);
    expect(result.week).toBe(50);
  });

  it('records the day a milestone is done, and clears it when it reopens', async () => {
    const days = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      const [row] = await tx<{ milestone_id: string }[]>`
        select milestone_id from project_milestone_save(${nehaUser}, ${alpha}, null, ' Beta ', '2027-04-15', 'done', ${TODAY})`;
      const id = row!.milestone_id;
      const [done] = await tx<
        { done_on: string }[]
      >`select done_on::text from project_milestones where id = ${id}`;
      await tx`select project_milestone_save(${nehaUser}, ${alpha}, ${id}, 'Beta', '2027-04-15', 'done', '2027-03-20')`;
      const [kept] = await tx<
        { done_on: string }[]
      >`select done_on::text from project_milestones where id = ${id}`;
      await tx`select project_milestone_save(${nehaUser}, ${alpha}, ${id}, 'Beta', '2027-04-15', 'in_progress', ${TODAY})`;
      const [open] = await tx<
        { done_on: string | null }[]
      >`select done_on::text from project_milestones where id = ${id}`;
      await tx`select project_milestone_delete(${nehaUser}, ${alpha}, ${id})`;
      const gone = await ruleOf(
        tx,
        (sp) => sp`select project_milestone_delete(${nehaUser}, ${alpha}, ${id})`,
      );
      return [done!.done_on, kept!.done_on, open!.done_on, gone];
    });
    expect(days).toEqual([TODAY, TODAY, null, 'milestone_not_found']);
  });

  it('takes a leaver off their projects and away from leading one', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { alpha } = await arrange(tx);
      await tx`update employees set status = 'notice_period', last_working_day = '2027-03-05', exit_reason = 'resigned' where id = ${neha}`;
      await tx`select hr_finish_exit(${neha}, null)`;
      const [project] = await tx<
        { lead_id: string | null }[]
      >`select lead_id from projects where id = ${alpha}`;
      const [member] = await tx<{ left_on: string }[]>`
        select left_on::text from project_members where project_id = ${alpha} and employee_id = ${neha}`;
      return { lead: project!.lead_id, left: member!.left_on };
    });
    expect(result).toEqual({ lead: null, left: '2027-03-05' });
  });

  it("lists someone's projects: current ones first, and only planning and active count", async () => {
    const rows = await inRollback(owner, async (tx) => {
      const { alpha, beta } = await arrange(tx);
      await tx`update projects set status = 'on_hold' where id = ${beta}`;
      await tx`insert into projects (code, name, status, start_date, end_date)
               values ('OLD', 'Old test', 'completed', '2026-01-01', '2026-06-30')`;
      await tx`insert into project_members (project_id, employee_id, role, allocation, joined_on, left_on)
               select id, ${rahul}, 'Frontend', 20, '2026-01-01', null from projects where code = 'OLD'`;
      await tx`insert into project_members (project_id, employee_id, role, allocation, joined_on, left_on)
               values (${alpha}, ${rahul}, 'QA', 10, '2026-12-01', '2026-12-31')`;
      return tx<{ code: string; is_current: boolean; counted: boolean; left_on: string | null }[]>`
        select code, is_current, counted, left_on from project_person_list(${hrUser}, ${rahul})`;
    });
    expect(rows.map((r) => [r.code, r.is_current, r.counted])).toEqual([
      ['ALP', true, true],
      ['BET', true, false],
      ['ALP', false, false],
      ['OLD', false, false],
    ]);
  });

  it('shows the allocation grid to managers for their people and to HR for everyone', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const direct = await tx<{ employee_id: string }[]>`
        select employee_id from project_allocation_grid(${managerUser}, 'direct')`;
      const under = await tx<{ employee_id: string; total_allocation: number }[]>`
        select employee_id, total_allocation from project_allocation_grid(${managerUser}, 'under')`;
      const company = await tx<{ employee_id: string }[]>`
        select employee_id from project_allocation_grid(${hrUser}, 'company')`;
      const managerCompany = await ruleOf(
        tx,
        (sp) => sp`select * from project_allocation_grid(${managerUser}, 'company')`,
      );
      const employee = await ruleOf(
        tx,
        (sp) => sp`select * from project_allocation_grid(${rahulUser}, 'direct')`,
      );
      return { direct, under, company, managerCompany, employee };
    });
    expect(result.direct.some((r) => r.employee_id === rahul)).toBe(false);
    expect(result.under.find((r) => r.employee_id === rahul)?.total_allocation).toBe(120);
    expect(result.company.length).toBeGreaterThan(result.under.length);
    expect(result.managerCompany).toContain('project.allocation.read');
    expect(result.employee).toContain('project.allocation.read');
  });

  it('no longer takes a free-text projects box on the profile', async () => {
    const rule = await inRollback(owner, (tx) =>
      ruleOf(
        tx,
        (sp) => sp`select profile_update_section(${rahulUser}, 'projects', '{"projects_md": "x"}')`,
      ),
    );
    expect(rule).toBe('invalid_section');
  });

  it("keeps the shared pieces away from the app's login", async () => {
    await expect(app`select project_allocation(${rahul})`).rejects.toThrow(/permission denied/);
    await expect(app`select project_can_edit(${rahulUser}, ${rahul})`).rejects.toThrow(
      /permission denied/,
    );
  });
});

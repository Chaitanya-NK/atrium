import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const TODAY = '2027-03-10';

let itUser: string;
let hrUser: string;
let nehaUser: string;
let rahulUser: string;
let rahul: string;
let aditya: string;
let vikram: string;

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
 * Known assets whatever the local database has seen: LT-001 with Rahul (Arjun's report),
 * LT-002 with Aditya (Neha's report), LT-003 in stock.
 */
const arrange = async (tx: postgres.TransactionSql) => {
  await tx`delete from assets`;
  for (const id of [rahul, aditya]) {
    await tx`update employees set status = 'active', archived_at = null where id = ${id}`;
  }
  const rows = await tx<{ id: string; tag: string }[]>`
    insert into assets (tag, kind, name, serial, status, holder_id, assigned_on, cost, notes, warranty_until)
    values ('LT-001', 'laptop', 'MacBook', 'S-1', 'in_use', ${rahul}, '2026-01-05', 150000, 'Secret', '2028-01-01'),
           ('LT-002', 'laptop', 'Dell', 'S-2', 'in_use', ${aditya}, '2026-02-01', 90000, null, null),
           ('LT-003', 'laptop', 'Dell', 'S-3', 'in_stock', null, null, 90000, null, null)
    returning id, tag`;
  const id = (tag: string) => rows.find((r) => r.tag === tag)!.id;
  return { lt1: id('LT-001'), lt2: id('LT-002'), lt3: id('LT-003') };
};

const save = (
  sp: postgres.TransactionSql,
  actor: string,
  fields: Partial<{
    id: string | null;
    kind: string;
    tag: string;
    serial: string | null;
    assignTo: string | null;
    cost: number | null;
  }> = {},
) => {
  const f = {
    id: null,
    kind: 'phone',
    tag: 'PH-001',
    serial: null,
    assignTo: null,
    cost: 70000,
    ...fields,
  };
  return sp<{ asset_id: string }[]>`
    select asset_id from asset_save(${actor}, ${f.id}, ${f.kind}::asset_kind, ${f.tag}, 'Pixel 8',
      ${f.serial}, '128 GB', null, '2027-03-01', ${f.cost}, '2028-03-01', null, ${f.assignTo},
      ${f.assignTo ? TODAY : null}, ${f.assignTo ? 'Case' : null}, ${TODAY})`;
};

const events = (tx: postgres.TransactionSql, assetId: string) =>
  tx<{ kind: string; employee_id: string | null; condition: string | null }[]>`
    select kind, employee_id, condition from asset_events where asset_id = ${assetId}
    order by happened_on, created_at`;

beforeAll(async () => {
  [itUser, hrUser, nehaUser, rahulUser, rahul, aditya, vikram] = await Promise.all([
    userIdOf('vikram.singh@lumen.example'),
    userIdOf(PEOPLE.hr),
    userIdOf('neha.gupta@lumen.example'),
    userIdOf(PEOPLE.employee),
    employeeIdOf('LUM014'),
    employeeIdOf('LUM010'),
    employeeIdOf('LUM006'),
  ]);
});

afterAll(closeAll);

describe('assets', () => {
  it('lets IT add an asset and hand it over at once; the history says both; others are refused', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [row] = await save(tx, itUser, { tag: ' ph-001 ', assignTo: aditya });
      const [asset] = await tx<
        { tag: string; status: string; holder_id: string; created_by: string }[]
      >`
        select tag, status, holder_id, created_by from assets where id = ${row!.asset_id}`;
      const refused = await ruleOf(tx, (sp) => save(sp, hrUser, { tag: 'PH-002' }));
      return { asset, history: await events(tx, row!.asset_id), refused };
    });
    expect(result.asset).toEqual({
      tag: 'PH-001',
      status: 'in_use',
      holder_id: aditya,
      created_by: vikram,
    });
    expect(result.history.map((e) => e.kind)).toEqual(['added', 'assigned']);
    expect(result.history[1]!.employee_id).toBe(aditya);
    expect(result.refused).toBe('Not allowed: asset.manage');
  });

  it("checks the tag matches the kind and isn't taken, and serials are unique per kind", async () => {
    const rules = await inRollback(owner, async (tx) => {
      await arrange(tx);
      return [
        await ruleOf(tx, (sp) => save(sp, itUser, { kind: 'phone', tag: 'LT-009' })),
        await ruleOf(tx, (sp) => save(sp, itUser, { kind: 'laptop', tag: 'LT-001' })),
        await ruleOf(tx, (sp) =>
          save(sp, itUser, { kind: 'laptop', tag: 'LT-009', serial: 's-1' }),
        ),
        await ruleOf(tx, (sp) => save(sp, itUser, { kind: 'phone', tag: 'PH-009', serial: 's-1' })),
        await ruleOf(tx, (sp) => save(sp, itUser, { cost: -1 })),
      ];
    });
    expect(rules).toEqual(['tag_invalid', 'tag_taken', 'serial_taken', 'ok', 'cost_invalid']);
  });

  it('suggests the next free tag of each kind', async () => {
    const [row] = await inRollback(owner, async (tx) => {
      await arrange(tx);
      return tx<
        { next_tags: Record<string, string> }[]
      >`select next_tags from asset_form_options(${itUser})`;
    });
    expect(row!.next_tags).toMatchObject({ laptop: 'LT-004', phone: 'PH-001' });
  });

  it('takes an asset back to stock, repair or lost by its condition', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { lt1, lt2, lt3 } = await arrange(tx);
      const take = (id: string, condition: string, on = TODAY) =>
        tx<
          { status: string }[]
        >`select status from asset_take_back(${itUser}, ${id}, ${condition}::asset_condition, ${on}, null, ${TODAY})`;
      const tooEarly = await ruleOf(
        tx,
        (sp) =>
          sp`select * from asset_take_back(${itUser}, ${lt1}, 'good', '2025-12-31', null, ${TODAY})`,
      );
      const notAssigned = await ruleOf(
        tx,
        (sp) =>
          sp`select * from asset_take_back(${itUser}, ${lt3}, 'good', ${TODAY}, null, ${TODAY})`,
      );
      const [good] = await take(lt1, 'good');
      const [lost] = await take(lt2, 'not_returned');
      const [after] = await tx<{ holder_id: string | null; assigned_on: string | null }[]>`
        select holder_id, assigned_on from assets where id = ${lt1}`;
      return { tooEarly, notAssigned, good, lost, after, history: await events(tx, lt2) };
    });
    expect(result.tooEarly).toBe('date_before_assigned');
    expect(result.notAssigned).toBe('not_assigned');
    expect(result.good!.status).toBe('in_stock');
    expect(result.lost!.status).toBe('lost');
    expect(result.after).toEqual({ holder_id: null, assigned_on: null });
    expect(result.history.at(-1)).toEqual({
      kind: 'lost',
      employee_id: aditya,
      condition: 'not_returned',
    });
  });

  it('keeps the holder through a repair, then gives it back; retiring needs nobody on it', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { lt1, lt3 } = await arrange(tx);
      const move = (id: string, action: string) =>
        tx<
          { status: string }[]
        >`select status from asset_change_status(${itUser}, ${id}, ${action}, ${TODAY}, null, ${TODAY})`;
      const [away] = await move(lt1, 'repair');
      const [holder] = await tx<
        { holder_id: string }[]
      >`select holder_id from assets where id = ${lt1}`;
      const retireHeld = await ruleOf(
        tx,
        (sp) =>
          sp`select * from asset_change_status(${itUser}, ${lt1}, 'retire', ${TODAY}, null, ${TODAY})`,
      );
      const [back] = await move(lt1, 'repaired');
      const foundInStock = await ruleOf(
        tx,
        (sp) =>
          sp`select * from asset_change_status(${itUser}, ${lt3}, 'found', ${TODAY}, null, ${TODAY})`,
      );
      const [retired] = await move(lt3, 'retire');
      const future = await ruleOf(
        tx,
        (sp) =>
          sp`select * from asset_change_status(${itUser}, ${lt1}, 'repair', '2027-03-11', null, ${TODAY})`,
      );
      return { away, holder, retireHeld, back, foundInStock, retired, future };
    });
    expect(result.away!.status).toBe('in_repair');
    expect(result.holder!.holder_id).toBe(rahul);
    expect(result.retireHeld).toBe('still_assigned');
    expect(result.back!.status).toBe('in_use');
    expect(result.foundInStock).toBe('status_not_allowed');
    expect(result.retired!.status).toBe('retired');
    expect(result.future).toBe('date_in_future');
  });

  it('shows HR everything with cost, a manager only their team without cost, and an employee only their own', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { lt1, lt2, lt3 } = await arrange(tx);
      const hrList = await tx<{ tag: string }[]>`select tag from asset_list(${hrUser})`;
      const nehaList = await tx<{ tag: string }[]>`select tag from asset_list(${nehaUser})`;
      const [hrAsset] = await tx<{ cost: string; notes: string }[]>`
        select cost, notes from asset_get(${hrUser}, ${lt1})`;
      const [nehaAsset] = await tx<
        { cost: string | null }[]
      >`select cost from asset_get(${nehaUser}, ${lt2})`;
      const nehaStock = await tx`select id from asset_get(${nehaUser}, ${lt3})`;
      const rahulList = await ruleOf(tx, (sp) => sp`select * from asset_list(${rahulUser})`);
      const mine = await tx<{ tag: string }[]>`select tag from asset_mine(${rahulUser})`;
      return { hrList, nehaList, hrAsset, nehaAsset, nehaStock, rahulList, mine };
    });
    expect(result.hrList.map((r) => r.tag)).toEqual(['LT-001', 'LT-002', 'LT-003']);
    expect(result.nehaList.map((r) => r.tag)).toEqual(['LT-002']);
    expect(result.hrAsset).toEqual({ cost: '150000.00', notes: 'Secret' });
    expect(result.nehaAsset!.cost).toBeNull();
    expect(result.nehaStock).toHaveLength(0);
    expect(result.rahulList).toBe('Not allowed: asset.read');
    expect(result.mine.map((r) => r.tag)).toEqual(['LT-001']);
  });

  it('records what changed, and hides changed costs from people who only see their team', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { lt2 } = await arrange(tx);
      await tx`select * from asset_save(${itUser}, ${lt2}, 'laptop', 'LT-002', 'Dell 7440', 'S-2', null,
        null, null, 95000, null, 'New note', null, null, null, ${TODAY})`;
      const [hr] = await tx<{ changes: Record<string, unknown> }[]>`
        select changes from asset_history(${hrUser}, ${lt2}) where kind = 'updated'`;
      const [neha] = await tx<{ changes: Record<string, unknown> }[]>`
        select changes from asset_history(${nehaUser}, ${lt2}) where kind = 'updated'`;
      return { hr: hr!.changes, neha: neha!.changes };
    });
    expect(result.hr).toEqual({
      name: ['Dell', 'Dell 7440'],
      cost: [90000, 95000],
      notes: [null, null],
    });
    expect(result.neha).toEqual({
      name: ['Dell', 'Dell 7440'],
      cost: [null, null],
      notes: [null, null],
    });
  });
});

import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const TODAY = '2027-03-10';

let itUser: string;
let hrUser: string;
let rahulUser: string;
let rahul: string;
let varun: string;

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

/** LT-001 with Rahul, AC-001 in stock, LT-002 and KY-001 with Varun, who leaves in 5 days. */
const arrange = async (tx: postgres.TransactionSql) => {
  await tx`delete from asset_requests`;
  await tx`delete from assets`;
  await tx`update employees set status = 'active', archived_at = null, last_working_day = null,
           exit_reason = null where status = 'notice_period' or id in (${rahul}, ${varun})`;
  await tx`update employees set status = 'notice_period', last_working_day = '2027-03-15',
           exit_reason = 'resigned' where id = ${varun}`;
  const rows = await tx<{ id: string; tag: string }[]>`
    insert into assets (tag, kind, name, status, holder_id, assigned_on) values
      ('LT-001', 'laptop', 'MacBook', 'in_use', ${rahul}, '2026-01-05'),
      ('AC-001', 'accessory', 'Monitor', 'in_stock', null, null),
      ('LT-002', 'laptop', 'Dell', 'in_use', ${varun}, '2026-01-05'),
      ('KY-001', 'key', 'Locker key', 'in_use', ${varun}, '2026-01-05')
    returning id, tag`;
  const id = (tag: string) => rows.find((r) => r.tag === tag)!.id;
  return { lt1: id('LT-001'), ac1: id('AC-001'), lt2: id('LT-002'), ky1: id('KY-001') };
};

const ask = (
  sp: postgres.TransactionSql,
  actor: string,
  kind: string,
  assetKind: string | null,
  assetId: string | null,
) =>
  sp<{ request_id: string; notify: { email: string }[]; asset_label: string | null }[]>`
    select request_id, notify, asset_label from asset_request_create(${actor}, ${kind}::asset_request_kind,
      ${assetKind}::asset_kind, ${assetId}, 'Second monitor', 'Two projects')`;

beforeAll(async () => {
  [itUser, hrUser, rahulUser, rahul, varun] = await Promise.all([
    userIdOf('vikram.singh@lumen.example'),
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
    employeeIdOf('LUM014'),
    employeeIdOf('LUM028'),
  ]);
});

afterAll(closeAll);

describe('asset requests', () => {
  it('files a request and names the IT people to email, not the requester or non-IT', async () => {
    const [row] = await inRollback(owner, async (tx) => {
      await arrange(tx);
      return ask(tx, rahulUser, 'new', 'accessory', null);
    });
    const emails = row!.notify.map((n) => n.email);
    expect(emails).toContain('vikram.singh@lumen.example');
    expect(emails).toContain('sameer.khan@lumen.example');
    expect(emails).not.toContain('rahul.verma@lumen.example');
    expect(emails).not.toContain('ananya.sharma@lumen.example');
  });

  it('only takes problem reports for your own asset, one open report at a time', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { lt1, lt2 } = await arrange(tx);
      const [first] = await ask(tx, rahulUser, 'problem', null, lt1);
      return {
        label: first!.asset_label,
        again: await ruleOf(tx, (sp) => ask(sp, rahulUser, 'problem', null, lt1)),
        notMine: await ruleOf(tx, (sp) => ask(sp, rahulUser, 'problem', null, lt2)),
        noKind: await ruleOf(tx, (sp) => ask(sp, rahulUser, 'new', null, null)),
      };
    });
    expect(result).toEqual({
      label: 'LT-001 · MacBook',
      again: 'already_reported',
      notMine: 'asset_not_yours',
      noKind: 'kind_required',
    });
  });

  it('gives something of the asked-for kind from stock, and records it on the request', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { ac1, lt2 } = await arrange(tx);
      const [req] = await ask(tx, rahulUser, 'new', 'accessory', null);
      const id = req!.request_id;
      const wrong = await ruleOf(
        tx,
        (sp) => sp`select asset_request_decide(${itUser}, ${id}, 'give', ${lt2}, null, ${TODAY})`,
      );
      const hr = await ruleOf(
        tx,
        (sp) => sp`select asset_request_decide(${hrUser}, ${id}, 'give', ${ac1}, null, ${TODAY})`,
      );
      await tx`select asset_request_decide(${itUser}, ${id}, 'give', ${ac1}, null, ${TODAY})`;
      const [asset] = await tx<{ status: string; holder_id: string }[]>`
        select status, holder_id from assets where id = ${ac1}`;
      const [mine] = await tx<{ status: string; asset: { tag: string } }[]>`
        select status, asset from asset_my_requests(${rahulUser})`;
      const twice = await ruleOf(
        tx,
        (sp) => sp`select asset_request_decide(${itUser}, ${id}, 'decline', null, 'No', ${TODAY})`,
      );
      return { wrong, hr, asset, mine, twice };
    });
    expect(result.wrong).toBe('wrong_kind');
    expect(result.hr).toBe('Not allowed: asset.manage');
    expect(result.asset).toEqual({ status: 'in_use', holder_id: rahul });
    expect(result.mine).toMatchObject({ status: 'done', asset: { tag: 'AC-001' } });
    expect(result.twice).toBe('not_waiting');
  });

  it('sends a reported asset to repair in their name; a decline needs a reason; cancel is yours only', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { lt1 } = await arrange(tx);
      const [problem] = await ask(tx, rahulUser, 'problem', null, lt1);
      await tx`select asset_request_decide(${itUser}, ${problem!.request_id}, 'repair', null, null, ${TODAY})`;
      const [asset] = await tx<{ status: string; holder_id: string }[]>`
        select status, holder_id from assets where id = ${lt1}`;
      const [other] = await ask(tx, rahulUser, 'new', 'phone', null);
      const noReason = await ruleOf(
        tx,
        (sp) =>
          sp`select asset_request_decide(${itUser}, ${other!.request_id}, 'decline', null, '  ', ${TODAY})`,
      );
      const notYours = await ruleOf(
        tx,
        (sp) => sp`select asset_request_cancel(${itUser}, ${other!.request_id})`,
      );
      await tx`select asset_request_cancel(${rahulUser}, ${other!.request_id})`;
      const mine = await tx<
        { status: string }[]
      >`select status from asset_my_requests(${rahulUser})`;
      return { asset, noReason, notYours, mine: mine.map((r) => r.status) };
    });
    expect(result.asset).toEqual({ status: 'in_repair', holder_id: rahul });
    expect(result.noReason).toBe('note_required');
    expect(result.notYours).toBe('not_waiting');
    expect(result.mine).toEqual(['done']);
  });
});

describe('leaving', () => {
  it("lists a leaver's checklist: what's with them, and what came back during the notice", async () => {
    const result = await inRollback(owner, async (tx) => {
      const { lt2 } = await arrange(tx);
      await tx`select * from asset_take_back(${itUser}, ${lt2}, 'damaged', '2027-03-09', 'Cracked', ${TODAY})`;
      const rows = await tx<
        {
          name: string;
          exited: boolean;
          items: { tag: string; state: string; condition: string | null }[];
        }[]
      >`
        select name, exited, items from asset_leavers(${hrUser})`;
      const refused = await ruleOf(tx, (sp) => sp`select * from asset_leavers(${rahulUser})`);
      return { rows, refused };
    });
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]!.name).toBe('Varun Chatterjee');
    expect(result.rows[0]!.items.map((i) => [i.tag, i.state, i.condition])).toEqual([
      ['KY-001', 'with_them', null],
      ['LT-002', 'collected', 'damaged'],
    ]);
    expect(result.refused).toBe('Not allowed: asset.read');
  });

  it('keeps someone on the list after the exit while something is still out, then drops them', async () => {
    const result = await inRollback(owner, async (tx) => {
      const { lt2, ky1 } = await arrange(tx);
      await tx`select hr_finish_exit(${varun}, ${hrUser})`;
      const [after] = await tx<{ exited: boolean }[]>`select exited from asset_leavers(${hrUser})`;
      const [holder] = await tx<
        { holder_id: string }[]
      >`select holder_id from assets where id = ${lt2}`;
      await tx`select * from asset_take_back(${itUser}, ${lt2}, 'good', ${TODAY}, null, ${TODAY})`;
      await tx`select * from asset_take_back(${itUser}, ${ky1}, 'not_returned', ${TODAY}, null, ${TODAY})`;
      const left = await tx`select * from asset_leavers(${hrUser})`;
      return { after, holder, left };
    });
    expect(result.after!.exited).toBe(true);
    expect(result.holder!.holder_id).toBe(varun);
    expect(result.left).toHaveLength(0);
  });
});

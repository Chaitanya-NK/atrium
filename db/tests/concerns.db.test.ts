import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let rahulUser: string;
let hrUser: string;
let arjunUser: string;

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

const report = (
  tx: postgres.TransactionSql,
  user: string,
  p: Record<string, unknown>,
  code: string | null = null,
) =>
  tx<{ id: string }[]>`
    select * from rc_report(${user}, ${tx.json({ body: 'Something that is not right at work.', ...p })}, ${code})`;

const notified = async (tx: postgres.TransactionSql, emp: string, id: string) => {
  const [row] = await tx<{ c: number }[]>`
    select count(*)::int as c from notifications n join employees e on e.user_id = n.user_id
    where e.emp_code = ${emp} and n.link = ${'/concerns/manage/' + id}`;
  return row!.c;
};

beforeAll(async () => {
  [rahulUser, hrUser, arjunUser] = await Promise.all([
    userIdOf(PEOPLE.employee),
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.manager),
  ]);
});

afterAll(closeAll);

describe('reporting a concern', () => {
  it('tells only the handlers of that kind', async () => {
    await inRollback(owner, async (tx) => {
      const [safety] = await report(tx, rahulUser, { kind: 'safety', anonymous: false });
      // HR (Ananya) handles safety; the ethics officers (Priya) don't.
      expect(await notified(tx, 'LUM005', safety!.id)).toBe(1);
      expect(await notified(tx, 'LUM007', safety!.id)).toBe(0);

      const [harassment] = await report(tx, rahulUser, { kind: 'harassment', anonymous: false });
      // Only the Internal Committee: Neha is on it, Shreya (finance) isn't.
      expect(await notified(tx, 'LUM009', harassment!.id)).toBe(1);
      expect(await notified(tx, 'LUM027', harassment!.id)).toBe(0);

      const [row] = await tx<{ outcome_by: string; received: string }[]>`
        select outcome_by::text, (received_at at time zone 'Asia/Kolkata')::date::text as received
        from concerns where id = ${harassment!.id}`;
      // POSH: 90 days for harassment.
      expect(new Date(row!.outcome_by).getTime() - new Date(row!.received).getTime()).toBe(
        90 * 86400000,
      );

      expect(
        await ruleOf(tx, (sp) => report(sp, rahulUser, { kind: 'gossip', anonymous: false })),
      ).toBe('invalid_kind');
      expect(
        await ruleOf(tx, (sp) =>
          report(sp, rahulUser, { kind: 'safety', anonymous: false, body: 'short' }),
        ),
      ).toBe('invalid_body');
    });
  });

  it('keeps an anonymous report with no trace of who sent it', async () => {
    await inRollback(owner, async (tx) => {
      const code = 'RC-ABCD-EFGH-JK23';
      expect(
        await ruleOf(tx, (sp) =>
          report(sp, rahulUser, { kind: 'unfair', anonymous: true }, 'nope'),
        ),
      ).toBe('invalid_code');
      const [anon] = await report(tx, rahulUser, { kind: 'unfair', anonymous: true }, code);
      const [row] = await tx<{ reporter_id: string | null; code_hash: Buffer }[]>`
        select reporter_id, code_hash from concerns where id = ${anon!.id}`;
      expect(row!.reporter_id).toBeNull();
      // Only a hash of the code is kept, never the code itself.
      expect(row!.code_hash.toString('utf8')).not.toContain('ABCD');

      // Nothing else in the database points from Rahul to the case.
      const [audit] = await tx<{ c: number }[]>`
        select count(*)::int as c from audit_log where entity_id::text = ${anon!.id}`;
      expect(audit!.c).toBe(0);
      const [mine] = await tx<
        { c: number }[]
      >`select count(*)::int as c from rc_mine(${rahulUser}) where id = ${anon!.id}`;
      expect(mine!.c).toBe(0);

      // Not even its reporter can open it by id: only with the code, typed any way.
      const [byId] = await tx<
        { found: boolean }[]
      >`select found from rc_case(${rahulUser}, ${anon!.id}, null)`;
      expect(byId!.found).toBe(false);
      const [byCode] = await tx<{ found: boolean; data: { kind: string; anonymous: boolean } }[]>`
        select found, data from rc_case(${arjunUser}, null, 'rc abcd efgh jk23')`;
      expect(byCode!.found).toBe(true);
      expect(byCode!.data.kind).toBe('unfair');
    });
  });

  it('counts wrong codes and stops guessing after ten an hour', async () => {
    await inRollback(owner, async (tx) => {
      for (let i = 0; i < 10; i++) {
        const [miss] = await tx<{ found: boolean }[]>`
          select found from rc_case(${arjunUser}, null, ${'RC-ZZZZ-ZZZZ-ZZ' + 'ABCDEFGHJK'[i] + 'Z'})`;
        expect(miss!.found).toBe(false);
      }
      expect(
        await ruleOf(
          tx,
          (sp) => sp`select * from rc_case(${arjunUser}, null, 'RC-7Q4M-9KX2-HB6T')`,
        ),
      ).toBe('too_many_tries');
      // Someone else can still use the right code.
      const [other] = await tx<
        { found: boolean }[]
      >`select found from rc_case(${hrUser}, null, 'RC-7Q4M-9KX2-HB6T')`;
      expect(other!.found).toBe(true);
    });
  });
});

describe('following a case', () => {
  it('shows a named case only to its reporter, without handler names or notes', async () => {
    await inRollback(owner, async (tx) => {
      const [row0] = await tx<{ id: string }[]>`
        select c.id from concerns c join employees e on e.id = c.reporter_id where e.emp_code = 'LUM014'`;
      const id = row0!.id;
      const [other] = await tx<
        { found: boolean }[]
      >`select found from rc_case(${arjunUser}, ${id}, null)`;
      expect(other!.found).toBe(false);
      const [own] = await tx<{ found: boolean; data: { messages: { body: string }[] } }[]>`
        select found, data from rc_case(${rahulUser}, ${id}, null)`;
      expect(own!.found).toBe(true);
      const text = JSON.stringify(own!.data);
      expect(text).not.toContain('Rota confirms'); // the internal note
      expect(text).not.toContain('Ananya');
      expect(own!.data.messages.length).toBe(2);
    });
  });

  it('lets the reporter reply and add files, which only show once uploaded', async () => {
    await inRollback(owner, async (tx) => {
      const code = 'RC-7Q4M-9KX2-HB6T';
      const [reply] = await tx<{ ok: boolean; message_id: string }[]>`
        select * from rc_reply(${arjunUser}, null, ${code}, 'One more thing I remembered.')`;
      expect(reply!.ok).toBe(true);
      const add = (sp: postgres.TransactionSql, key: string, size = 1000) =>
        sp<{ ok: boolean; file_id: string }[]>`
          select * from rc_file_add(${arjunUser}, null, ${code}, ${reply!.message_id}, ${key}, 'chat.png', ${size}, 'image/png')`;
      expect(await ruleOf(tx, (sp) => add(sp, 'elsewhere/x.png'))).toBe('invalid_file');
      expect(
        await ruleOf(tx, (sp) =>
          add(sp, 'concerns/0f7c2b9e-5d4a-4c1b-9e8f-1a2b3c4d5e6f.png', 30_000_000),
        ),
      ).toBe('invalid_file');
      const [file] = await add(tx, 'concerns/0f7c2b9e-5d4a-4c1b-9e8f-1a2b3c4d5e6f.png');
      const view = async () => {
        const [row] = await tx<{ data: { messages: { files: unknown[] }[] } }[]>`
          select data from rc_case(${arjunUser}, null, ${code})`;
        return row!.data.messages.at(-1)!.files.length;
      };
      expect(await view()).toBe(0);
      await tx`select * from rc_file_ready(${arjunUser}, null, ${code}, ${file!.file_id})`;
      expect(await view()).toBe(1);
      const [dl] = await tx<{ ok: boolean; storage_key: string }[]>`
        select * from rc_file(${arjunUser}, null, ${code}, ${file!.file_id})`;
      expect(dl!.storage_key).toMatch(/^concerns\//);
      // The uploads table, which records who uploaded what, isn't used.
      const [uploads] = await tx<{ c: number }[]>`
        select count(*)::int as c from uploads where storage_key = ${dl!.storage_key}`;
      expect(uploads!.c).toBe(0);
    });
  });
});

const inbox = (tx: postgres.TransactionSql, user: string, tab = 'open') =>
  tx<{ id: string; kind: string; reporter: string | null; escalated: boolean }[]>`
    select * from rc_inbox(${user}, ${tab})`;

describe('handling concerns', () => {
  it('shows each handler only their kinds, and the CEO only escalated cases', async () => {
    await inRollback(owner, async (tx) => {
      const [neha, priya, meera] = await Promise.all([
        userIdOf('neha.gupta@lumen.example'),
        userIdOf('priya.nair@lumen.example'),
        userIdOf('meera.iyer@lumen.example'),
      ]);
      // Neha is on the Internal Committee only: harassment, and not her own named case.
      expect(new Set((await inbox(tx, neha)).map((r) => r.kind))).toEqual(new Set(['harassment']));
      // Priya is an ethics officer.
      expect(new Set((await inbox(tx, priya)).map((r) => r.kind))).toEqual(new Set(['ethics']));
      // Meera (CEO) sees only what missed a deadline.
      const ceo = await inbox(tx, meera);
      expect(ceo.length).toBeGreaterThan(0);
      expect(ceo.every((r) => r.escalated)).toBe(true);
      // Anonymous cases never name anyone; named ones do.
      const hr = await inbox(tx, hrUser);
      expect(hr.some((r) => r.reporter === 'Rahul Verma')).toBe(true);
      const [anonCase] = await tx<
        { id: string }[]
      >`select id from concerns where kind = 'harassment'`;
      expect(hr.find((r) => r.id === anonCase!.id)?.reporter).toBeNull();
      // Someone outside: Rahul handles nothing, and can't open a case as a handler.
      expect(await inbox(tx, rahulUser)).toHaveLength(0);
      expect(
        await ruleOf(tx, (sp) => sp`select * from rc_handler_case(${rahulUser}, ${anonCase!.id})`),
      ).toBe('not_found');
    });
  });

  it('acknowledges, replies, keeps notes internal and closes with an outcome', async () => {
    await inRollback(owner, async (tx) => {
      const [neha] = await tx<{ id: string }[]>`
        select c.id from concerns c join employees e on e.id = c.reporter_id
        where e.emp_code = 'LUM009' and c.status = 'new'`;
      const id = neha!.id;
      await tx`select * from rc_handler_message(${hrUser}, ${id}, 'Only for HR: check the promotion notes.', true)`;
      let [row] = await tx<{ status: string }[]>`select status from concerns where id = ${id}`;
      expect(row!.status).toBe('new'); // a note doesn't acknowledge
      await tx`select * from rc_handler_message(${hrUser}, ${id}, 'Thank you. We are looking at the promotion round.', false)`;
      [row] = await tx<{ status: string }[]>`select status from concerns where id = ${id}`;
      expect(row!.status).toBe('acknowledged');
      const [told] = await tx<{ c: number }[]>`
        select count(*)::int as c from notifications n join employees e on e.user_id = n.user_id
        where e.emp_code = 'LUM009' and n.ref like ${'concern:' + id + ':%'}`;
      expect(told!.c).toBe(2); // acknowledged, and the reply
      const nehaUser = await userIdOf('neha.gupta@lumen.example');
      const [view] = await tx<
        { data: { messages: { body: string }[] } }[]
      >`select data from rc_case(${nehaUser}, ${id}, null)`;
      expect(JSON.stringify(view!.data)).not.toContain('Only for HR');

      expect(await ruleOf(tx, (sp) => sp`select rc_close(${hrUser}, ${id}, 'upheld', 'ok')`)).toBe(
        'invalid_note',
      );
      expect(
        await ruleOf(
          tx,
          (sp) => sp`select rc_close(${hrUser}, ${id}, 'maybe', 'A proper note here.')`,
        ),
      ).toBe('invalid_outcome');
      await tx`select rc_close(${hrUser}, ${id}, 'informal', 'Your manager will explain the decision in your next 1:1.')`;
      [row] = await tx<{ status: string }[]>`select status from concerns where id = ${id}`;
      expect(row!.status).toBe('closed');
      expect(
        await ruleOf(
          tx,
          (sp) => sp`select * from rc_reply(${nehaUser}, ${id}, null, 'One more thing')`,
        ),
      ).toBe('closed');
    });
  });

  it('escalates a late case once, and the report hides groups under 3', async () => {
    await inRollback(owner, async (tx) => {
      const meera = await userIdOf('meera.iyer@lumen.example');
      const [late] = await tx<{ id: string }[]>`
        insert into concerns (kind, anonymous, code_hash, body, received_at, acknowledge_by, outcome_by)
        values ('safety', true, rc_code_hash('RC-TTTT-TTTT-TTTT'), 'A late one for the test.', now() - interval '10 days',
                current_date - 5, current_date + 20) returning id`;
      const [first] = await tx<
        { escalated: number }[]
      >`select escalated from job_concerns_run(now())`;
      expect(first!.escalated).toBeGreaterThanOrEqual(1);
      const [again] = await tx<
        { escalated: number }[]
      >`select escalated from job_concerns_run(now())`;
      expect(again!.escalated).toBe(0);
      expect((await inbox(tx, meera)).some((r) => r.id === late!.id)).toBe(true);

      const [stats] = await tx<
        { data: { byQuarter: { kinds: Record<string, number | null>; few: string[] }[] } }[]
      >`
        select data from rc_stats(${hrUser}, extract(year from now())::int)`;
      for (const q of stats!.data.byQuarter) {
        for (const [kind, n] of Object.entries(q.kinds)) {
          if (n === null) expect(q.few).toContain(kind);
          else expect(n === 0 || n >= 3).toBe(true);
        }
      }
      expect(await ruleOf(tx, (sp) => sp`select * from rc_stats(${rahulUser}, 2026)`)).toBe(
        'forbidden',
      );
    });
  });
});

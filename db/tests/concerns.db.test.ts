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

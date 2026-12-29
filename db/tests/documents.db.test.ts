import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

const TODAY = '2099-01-20';

let hrUser: string;
let rahulUser: string;
let nehaUser: string;
let rahul: string;
let ananya: string;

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

/** A finished upload owned by someone, as the browser leaves it before the document is added. */
const upload = async (tx: postgres.TransactionSql, ownerId: string) => {
  const [u] = await tx<{ id: string }[]>`
    insert into uploads (owner_id, storage_key, content_type)
    values (${ownerId}, ${'documents/t-' + crypto.randomUUID() + '.pdf'}, 'application/pdf')
    returning id`;
  return u!.id;
};

const add = (
  sp: postgres.TransactionSql,
  actor: string,
  employee: string,
  uploadId: string,
  over: Partial<{ category: string; title: string; type: string | null }> = {},
) =>
  sp<{ document_id: string }[]>`
    select document_id from documents_add(${actor}, ${employee}, ${over.category ?? 'id'}::document_category,
      ${over.title ?? 'Passport'}, ${over.type ?? null}, ${uploadId}, 'pass/port.pdf', 2048)`;

const typeId = async (tx: postgres.TransactionSql, title: string) =>
  (await tx<{ id: string }[]>`select id from required_document_types where title = ${title}`)[0]!
    .id;

beforeAll(async () => {
  [hrUser, rahulUser, nehaUser, rahul, ananya] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
    userIdOf('neha.gupta@lumen.example'),
    employeeIdOf('LUM014'),
    employeeIdOf('LUM005'),
  ]);
});

afterAll(closeAll);

describe('a person’s documents', () => {
  it('lets the person and HR add and read them, and nobody else, not even the manager', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [mine] = await add(tx, rahulUser, rahul, await upload(tx, rahul));
      const [fromHr] = await add(tx, hrUser, rahul, await upload(tx, ananya), {
        category: 'contract',
        title: 'Offer letter',
      });
      const list = await tx<
        { id: string; source: string; file_name: string; can_remove: boolean }[]
      >`
        select id, source::text, file_name, can_remove from documents_list(${rahulUser}, ${rahul})`;
      return {
        mine: mine!.document_id,
        fromHr: fromHr!.document_id,
        list,
        manager: await ruleOf(tx, (sp) => sp`select * from documents_list(${nehaUser}, ${rahul})`),
        managerAdds: await ruleOf(tx, async (sp) =>
          add(sp, nehaUser, rahul, await upload(sp, rahul)),
        ),
        files: {
          rahul: (await tx`select 1 from documents_file(${rahulUser}, ${mine!.document_id})`)
            .length,
          neha: (await tx`select 1 from documents_file(${nehaUser}, ${mine!.document_id})`).length,
        },
      };
    });
    const byId = new Map(result.list.map((d) => [d.id, d]));
    expect(byId.get(result.mine)).toMatchObject({
      source: 'self',
      file_name: 'pass_port.pdf',
      can_remove: true,
    });
    expect(byId.get(result.fromHr)).toMatchObject({ source: 'hr', can_remove: false });
    expect(result.manager).toBe('Not allowed: documents');
    expect(result.managerAdds).toBe('Not allowed: documents');
    expect(result.files).toEqual({ rahul: 1, neha: 0 });
  });

  it('keeps HR’s letters out of the person’s reach, and frees the file of a removed document', async () => {
    const result = await inRollback(owner, async (tx) => {
      const hrUpload = await upload(tx, ananya);
      const [letter] = await add(tx, hrUser, rahul, hrUpload, {
        category: 'contract',
        title: 'Letter',
      });
      const ownUpload = await upload(tx, rahul);
      const [own] = await add(tx, rahulUser, rahul, ownUpload);
      const rules = [
        await ruleOf(tx, (sp) => sp`select documents_remove(${rahulUser}, ${letter!.document_id})`),
        await ruleOf(
          tx,
          (sp) =>
            sp`select documents_update(${rahulUser}, ${letter!.document_id}, 'contract', 'Mine now', null)`,
        ),
        await ruleOf(tx, (sp) => add(sp, rahulUser, rahul, ownUpload)),
        await ruleOf(tx, async (sp) =>
          add(sp, rahulUser, rahul, await upload(sp, rahul), { title: ' ' }),
        ),
      ];
      await tx`select documents_remove(${rahulUser}, ${own!.document_id})`;
      const [status] = await tx<
        { status: string }[]
      >`select status::text from uploads where id = ${ownUpload}`;
      const events = await tx<{ kind: string }[]>`
        select kind from documents_activity(${hrUser}, ${rahul}) where title = 'Passport'`;
      return { rules, status: status!.status, events: events.map((e) => e.kind) };
    });
    expect(result.rules).toEqual([
      'added_by_hr',
      'Not allowed: documents',
      'invalid_upload',
      'title_invalid',
    ]);
    expect(result.status).toBe('expired');
    expect(result.events).toEqual(['removed', 'added']);
  });
});

describe('required documents', () => {
  it('shows what is missing, and reminds once a day', async () => {
    const result = await inRollback(owner, async (tx) => {
      const required = async () =>
        (
          await tx<{ title: string; since: Date | null }[]>`
            select title, since from documents_required(${hrUser}, ${rahul})`
        )
          .filter((r) => r.since === null)
          .map((r) => r.title);
      const before = await required();
      const remind = (sp: postgres.TransactionSql, actor = hrUser) =>
        sp<{ email: string; missing: string[] }[]>`
          select email, missing from documents_claim_reminder(${actor}, ${rahul}, ${TODAY})`;
      const [first] = await remind(tx);
      const again = await ruleOf(tx, (sp) => remind(sp));
      const byRahul = await ruleOf(tx, (sp) => remind(sp, rahulUser));
      for (const title of before) {
        await add(tx, rahulUser, rahul, await upload(tx, rahul), {
          title,
          type: await typeId(tx, title),
        });
      }
      return {
        before,
        first,
        again,
        byRahul,
        after: await required(),
        nothing: await ruleOf(
          tx,
          (sp) => sp`select * from documents_claim_reminder(${hrUser}, ${rahul}, '2099-01-21')`,
        ),
      };
    });
    expect(result.before.length).toBeGreaterThan(0);
    expect(result.first).toEqual({ email: 'rahul.verma@lumen.example', missing: result.before });
    expect(result.again).toBe('already_reminded');
    expect(result.byRahul).toBe('Not allowed: documents.manage');
    expect(result.after).toEqual([]);
    expect(result.nothing).toBe('nothing_missing');
  });

  it('lets only HR change the list', async () => {
    const result = await inRollback(owner, async (tx) => {
      const save = (
        sp: postgres.TransactionSql,
        actor: string,
        title: string,
        id: string | null = null,
      ) =>
        sp<{ type_id: string }[]>`
          select type_id from documents_required_save(${actor}, ${id}, ${title}, 'education')`;
      const [made] = await save(tx, hrUser, 'Twelfth marksheet');
      return {
        rules: [
          await ruleOf(tx, (sp) => save(sp, rahulUser, 'Anything')),
          await ruleOf(tx, (sp) => save(sp, hrUser, 'pan CARD')),
          await ruleOf(tx, (sp) => save(sp, hrUser, ' ')),
        ],
        removed: await ruleOf(
          tx,
          (sp) => sp`select documents_required_remove(${hrUser}, ${made!.type_id})`,
        ),
      };
    });
    expect(result.rules).toEqual(['Not allowed: documents.manage', 'title_taken', 'title_invalid']);
    expect(result.removed).toBe('ok');
  });
});

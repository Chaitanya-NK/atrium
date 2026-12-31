import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let rahulUser: string;
let hrUser: string;
let itUser: string;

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

const save = (
  tx: postgres.TransactionSql,
  user: string,
  o: {
    id?: string | null;
    space?: string;
    kind?: string;
    title?: string;
    body?: string;
    publish?: boolean;
    all?: boolean;
    audience?: postgres.JSONValue;
  } = {},
) =>
  tx<{ id: string; version: number }[]>`
    select * from kb_save(${user}, ${o.id ?? null}, ${o.space ?? 'it'}, ${o.kind ?? 'article'},
      ${o.title ?? 'Test article'}, ${o.body ?? '<p>Hello there</p>'}, ${o.body ?? 'Hello there'},
      null, null, ${o.all ?? true}, ${tx.json(o.audience ?? [])}, 6, 'note', ${o.publish ?? false})`;

const idOf = async (tx: postgres.TransactionSql, title: string) => {
  const [row] = await tx<{ id: string }[]>`select id from kb_entries where title = ${title}`;
  return row!.id;
};

beforeAll(async () => {
  [rahulUser, hrUser, itUser] = await Promise.all([
    userIdOf(PEOPLE.employee),
    userIdOf(PEOPLE.hr),
    userIdOf('vikram.singh@lumen.example'),
  ]);
});

afterAll(closeAll);

describe('who reads and who writes', () => {
  it('lets a team write only its own space, and hides drafts and other audiences', async () => {
    const result = await inRollback(owner, async (tx) => {
      const titles = async (user: string) =>
        (await tx<{ title: string }[]>`select title from kb_list(${user}, 'it')`).map(
          (r) => r.title,
        );
      const draft = await idOf(tx, 'Moving to the new device management tool');
      return {
        employeeWrites: await ruleOf(tx, (sp) => save(sp, rahulUser)),
        itWritesIt: await ruleOf(tx, (sp) => save(sp, itUser)),
        itWritesHr: await ruleOf(tx, (sp) => save(sp, itUser, { space: 'hr' })),
        rahulSees: await titles(rahulUser),
        itSees: await titles(itUser),
        rahulOpensDraft: await ruleOf(tx, (sp) => sp`select * from kb_get(${rahulUser}, ${draft})`),
        spaces: await tx<{ space: string; can_edit: boolean }[]>`
          select space, can_edit from kb_spaces(${hrUser}) order by space`,
      };
    });
    expect(result.employeeWrites).toBe('forbidden');
    expect(result.itWritesIt).toBe('ok');
    expect(result.itWritesHr).toBe('forbidden');
    expect(result.rahulSees).toContain('Connecting to the VPN from home');
    expect(result.rahulSees).not.toContain('Moving to the new device management tool');
    expect(result.itSees).toContain('Moving to the new device management tool');
    expect(result.rahulOpensDraft).toBe('not_found');
    expect(result.spaces.filter((s) => s.can_edit).map((s) => s.space)).toEqual(['hr']);
  });
});

describe('drafts and versions', () => {
  it('keeps a draft hidden after publishing, versions every publish, and restores', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [created] = await save(tx, itUser, { title: 'Wi-Fi', body: 'One', publish: true });
      const id = created!.id;
      await save(tx, itUser, { id, title: 'Wi-Fi', body: 'Two (draft)' });
      const [seen] = await tx<{ body: string; has_draft: boolean }[]>`
        select body, has_draft from kb_get(${rahulUser}, ${id})`;
      const [editing] = await tx<
        { body: string }[]
      >`select body from kb_edit_get(${itUser}, ${id})`;
      const [second] = await save(tx, itUser, { id, title: 'Wi-Fi', body: 'Two', publish: true });
      const [restored] = await tx<
        { version: number }[]
      >`select * from kb_restore(${itUser}, ${id}, 1)`;
      const [now] = await tx<{ body: string }[]>`select body from kb_get(${rahulUser}, ${id})`;
      const versions = await tx<{ version: number; note: string }[]>`
        select version, note from kb_versions_list(${itUser}, ${id})`;
      const readerHistory = await ruleOf(
        tx,
        (sp) => sp`select * from kb_versions_list(${rahulUser}, ${id})`,
      );
      return { created, seen, editing, second, restored, now, versions, readerHistory };
    });
    expect(result.created!.version).toBe(1);
    expect(result.seen).toEqual({ body: 'One', has_draft: true });
    expect(result.editing).toEqual({ body: 'Two (draft)' });
    expect(result.second!.version).toBe(2);
    expect(result.restored).toEqual({ version: 3 });
    expect(result.now).toEqual({ body: 'One' });
    expect(result.versions.map((v) => v.version)).toEqual([3, 2, 1]);
    expect(result.versions[0]!.note).toBe('Restored version 1');
    expect(result.readerHistory).toBe('not_found');
  });

  it('needs an answer for an FAQ and a file for a file entry', async () => {
    const result = await inRollback(owner, async (tx) => ({
      faq: await ruleOf(tx, (sp) => save(sp, itUser, { kind: 'faq', body: '  ', publish: true })),
      file: await ruleOf(tx, (sp) => save(sp, itUser, { kind: 'file', body: '', publish: true })),
    }));
    expect(result.faq).toBe('invalid_answer');
    expect(result.file).toBe('needs_file');
  });
});

describe('votes, reads and reviews', () => {
  it('counts one changeable vote and one read a day per person', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await idOf(tx, 'What Wi-Fi do guests use?');
      await tx`delete from kb_votes where entry_id = ${id}`;
      await tx`delete from kb_reads where entry_id = ${id}`;
      await tx`select kb_vote(${rahulUser}, ${id}, true)`;
      await tx`select kb_vote(${rahulUser}, ${id}, false)`;
      await tx`select * from kb_get(${rahulUser}, ${id})`;
      await tx`select * from kb_get(${rahulUser}, ${id})`;
      const [row] = await tx<{ helpful: number; not_helpful: number; reads: number }[]>`
        select helpful, not_helpful, reads from kb_list(${itUser}, 'it') where id = ${id}`;
      return row;
    });
    expect(result).toEqual({ helpful: 0, not_helpful: 1, reads: 1 });
  });

  it('tells the owner once when a review is due, and a review clears it', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await idOf(tx, 'Getting a new laptop or a replacement');
      const ref = `kb:${id}:review`;
      const [{ told: first } = { told: 0 }] = await tx<{ told: number }[]>`
        select * from job_kb_reviews(att_local_today() + 200)`;
      const [{ told: again } = { told: 0 }] = await tx<{ told: number }[]>`
        select * from job_kb_reviews(att_local_today() + 200)`;
      const needs = () =>
        tx`select 1 from notifications where ref = ${ref} and needs_action and done_at is null`;
      const before = (await needs()).length;
      const [sameer] = await tx<
        { id: string }[]
      >`select id from users where email = 'sameer.khan@lumen.example'`;
      await tx`select kb_mark_reviewed(${sameer!.id}, ${id})`;
      const after = (await needs()).length;
      return { first, again, before, after };
    });
    expect(result.first).toBeGreaterThan(5);
    expect(result.again).toBe(0);
    expect(result.before).toBe(1);
    expect(result.after).toBe(0);
  });
});

describe('audience picker', () => {
  it('lets space editors pick groups, and nobody else who writes nothing', async () => {
    const result = await inRollback(owner, async (tx) => ({
      it: await ruleOf(tx, (sp) => sp`select * from ann_audience_options(${itUser})`),
      employee: await ruleOf(tx, (sp) => sp`select * from ann_audience_options(${rahulUser})`),
    }));
    expect(result).toEqual({ it: 'ok', employee: 'forbidden' });
  });
});

describe('search', () => {
  it('finds by words, prefixes and typos, only what the person may read', async () => {
    const result = await inRollback(owner, async (tx) => {
      const titles = async (user: string, q: string) =>
        (await tx<{ title: string }[]>`select title from kb_search(${user}, ${q}, null, 5)`).map(
          (r) => r.title,
        );
      // Something for Engineering only, published.
      const [eng] = await tx<
        { id: string }[]
      >`select id from departments where name = 'Engineering'`;
      await save(tx, itUser, {
        title: 'Staging database passwords',
        body: 'Ask the platform lead',
        publish: true,
        all: false,
        audience: [{ kind: 'department', id: eng!.id }],
      });
      const [rahulDept] = await tx<{ name: string }[]>`
        select d.name from employees e join departments d on d.id = e.department_id
        join users u on u.id = e.user_id where u.id = ${rahulUser}`;
      return {
        word: await titles(rahulUser, 'vpn'),
        prefix: await titles(rahulUser, 'carry forw'),
        typo: await titles(rahulUser, 'vpm'),
        engineering: await titles(rahulUser, 'staging database'),
        hr: await titles(hrUser, 'staging database'),
        rahulInEngineering: rahulDept?.name === 'Engineering',
        suggest: (
          await tx<{ title: string }[]>`
            select title from kb_suggest(${rahulUser}, 'it', 'VPN keeps disconnecting at home')`
        ).map((r) => r.title),
        cmdK: await tx<{ kind: string; title: string }[]>`
          select kind, title from search_records(${rahulUser}, 'vpn', 4) where kind = 'article'`,
      };
    });
    expect(result.word[0]).toBe('Connecting to the VPN from home');
    expect(result.prefix[0]).toBe('How leave carry-forward works');
    expect(result.typo).toContain('Connecting to the VPN from home');
    expect(result.rahulInEngineering).toBe(true);
    expect(result.engineering[0]).toBe('Staging database passwords');
    expect(result.hr).not.toContain('Staging database passwords');
    expect(result.suggest[0]).toBe('Connecting to the VPN from home');
    expect(result.cmdK).toEqual([{ kind: 'article', title: 'Connecting to the VPN from home' }]);
  });
});

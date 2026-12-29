import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let rahulUser: string;
let hrUser: string;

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

type Saved = { id: string };
const save = (
  tx: postgres.TransactionSql,
  o: {
    title?: string;
    all?: boolean;
    audience?: { kind: string; id: string }[];
    at?: string | null;
    ack?: boolean;
    pinned?: boolean;
    email?: boolean;
    draft?: boolean;
  } = {},
) =>
  tx<Saved[]>`select * from ann_save(${hrUser}, null, ${o.title ?? 'Test news'}, 'Body text',
    ${o.all ?? true}, ${tx.json(o.audience ?? [])}, ${o.at ?? null}, null, ${o.pinned ?? false},
    ${o.ack ?? false}, ${o.email ?? false}, ${o.draft ?? false})`;

const titles = (rows: { title: string }[]) => rows.map((r) => r.title);

beforeAll(async () => {
  [rahulUser, hrUser] = await Promise.all([userIdOf(PEOPLE.employee), userIdOf(PEOPLE.hr)]);
});

afterAll(closeAll);

describe('announcements', () => {
  it('shows each person only what is published and meant for them', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [rahulDept] = await tx<{ id: string; other: string }[]>`
        select e.department_id as id,
               (select d.id from departments d where d.id <> e.department_id limit 1) as other
        from employees e where e.user_id = ${rahulUser}`;
      await save(tx, { title: 'For everyone' });
      await save(tx, {
        title: 'For Rahul’s department',
        all: false,
        audience: [{ kind: 'department', id: rahulDept!.id }],
      });
      await save(tx, {
        title: 'For another department',
        all: false,
        audience: [{ kind: 'department', id: rahulDept!.other }],
      });
      await save(tx, { title: 'Later', at: '2099-01-01T09:00:00+05:30' });
      await save(tx, { title: 'Draft', draft: true });
      const asRahul = await tx<
        { title: string }[]
      >`select title from ann_list(${rahulUser}, 'current')`;
      const asHr = await tx<{ title: string; scheduled: boolean; draft: boolean }[]>`
        select title, scheduled, draft from ann_list(${hrUser}, 'current')`;
      const notAllowed = await ruleOf(
        tx,
        (sp) =>
          sp`select * from ann_save(${rahulUser}, null, 'x', 'y', true, '[]', null, null, false, false, false, false)`,
      );
      const noAudience = await ruleOf(tx, (sp) => save(sp, { all: false, audience: [] }));
      return { asRahul: titles(asRahul), asHr, notAllowed, noAudience };
    });
    expect(result.asRahul).toContain('For everyone');
    expect(result.asRahul).toContain('For Rahul’s department');
    expect(result.asRahul).not.toContain('For another department');
    expect(result.asRahul).not.toContain('Later');
    expect(result.asRahul).not.toContain('Draft');
    expect(result.asHr.find((r) => r.title === 'Later')?.scheduled).toBe(true);
    expect(result.asHr.find((r) => r.title === 'Draft')?.draft).toBe(true);
    expect(result.notAllowed).toBe('forbidden');
    expect(result.noAudience).toBe('no_audience');
  });

  it('sends once, asks for a confirmation, and the banner goes when confirmed', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`update announcements set pinned = false`;
      await tx`update notification_prefs set email = false where kind = 'company'`;
      const [a] = await save(tx, { title: 'Please read', ack: true, pinned: true, email: true });
      const [first] = await tx<{ sent: number }[]>`select * from job_announcements_send()`;
      const [second] = await tx<{ sent: number }[]>`select * from job_announcements_send()`;
      const [note] = await tx<{ needs_action: boolean; email_state: string }[]>`
        select needs_action, email_state::text from notifications
        where user_id = ${rahulUser} and ref = ${`announcement:${a!.id}:${rahulUser}`}`;
      const [moment] = await tx<{ kind: string }[]>`
        select m.kind::text from announcements x join moments m on m.id = x.moment_id where x.id = ${a!.id}`;
      const bannerBefore = await tx<
        { title: string }[]
      >`select title from ann_banner(${rahulUser})`;
      const closeIgnored = await tx`select ann_close_banner(${rahulUser}, ${a!.id})`;
      const bannerStill = await tx<{ title: string }[]>`select title from ann_banner(${rahulUser})`;
      await tx`select ann_confirm(${rahulUser}, ${a!.id})`;
      const bannerAfter = await tx<{ title: string }[]>`select title from ann_banner(${rahulUser})`;
      const [done] = await tx<{ done: boolean }[]>`
        select done_at is not null as done from notifications
        where user_id = ${rahulUser} and ref = ${`announcement:${a!.id}:${rahulUser}`}`;
      const [row] = await tx<{ confirmed: number; opened: number }[]>`
        select confirmed, opened from ann_list(${hrUser}, 'current') where id = ${a!.id}`;
      return {
        first,
        second,
        note,
        moment,
        bannerBefore,
        closeIgnored,
        bannerStill,
        bannerAfter,
        done,
        row,
      };
    });
    expect(result.first!.sent).toBeGreaterThanOrEqual(1);
    expect(result.second!.sent).toBe(0);
    // "Also email everyone" goes even to people who turned these emails off.
    expect(result.note).toEqual({ needs_action: true, email_state: 'pending' });
    expect(result.moment).toEqual({ kind: 'announcement' });
    expect(titles(result.bannerBefore)).toEqual(['Please read']);
    expect(titles(result.bannerStill)).toEqual(['Please read']);
    expect(result.bannerAfter).toEqual([]);
    expect(result.done).toEqual({ done: true });
    expect(result.row).toEqual({ confirmed: 1, opened: 1 });
  });

  it('only emails people who chose to when the poster did not ask', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [a] = await save(tx, { title: 'FYI' });
      await tx`select * from job_announcements_send()`;
      return tx<{ email_state: string }[]>`
        select email_state::text from notifications
        where user_id = ${rahulUser} and ref = ${`announcement:${a!.id}:${rahulUser}`}`;
    });
    expect(result).toEqual([{ email_state: 'none' }]);
  });
});

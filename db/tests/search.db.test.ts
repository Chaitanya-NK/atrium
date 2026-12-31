import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let rahulUser: string;
let hrUser: string;

type Person = { name: string; exited: boolean; matched_skill: string | null };
const names = (rows: Person[]) => rows.map((r) => r.name);

beforeAll(async () => {
  [rahulUser, hrUser] = await Promise.all([userIdOf(PEOPLE.employee), userIdOf(PEOPLE.hr)]);
});

afterAll(closeAll);

describe('people search', () => {
  it('finds by name, forgives a typo, and matches codes, emails and skills', async () => {
    const result = await inRollback(owner, async (tx) => {
      const q = (text: string) =>
        tx<
          Person[]
        >`select name, exited, matched_skill from search_people(${rahulUser}, ${text}, 5)`;
      return {
        prefix: await q('pri'),
        typo: await q('prya'),
        code: await q('lum014'),
        email: await q('rahul.v'),
        skill: await q('react'),
        wildcard: await q('%'),
        empty: await q('   '),
        short: await q('ne'),
      };
    });
    expect(result.prefix[0]?.name).toBe('Priya Nair');
    expect(result.typo[0]?.name).toBe('Priya Nair');
    expect(names(result.code)).toEqual(['Rahul Verma']);
    expect(names(result.email)).toEqual(['Rahul Verma']);
    expect(result.skill.length).toBeGreaterThan(0);
    expect(result.skill.every((r) => r.matched_skill === 'React')).toBe(true);
    // % is a character to look for, not "anything".
    expect(result.wildcard).toEqual([]);
    expect(result.empty).toEqual([]);
    // Two letters match the start of a word only, not every "Engineer" in the middle of a title.
    expect(result.short[0]?.name).toBe('Neha Gupta');
    expect(names(result.short)).not.toContain('Aditya Kulkarni');
  });

  it('shows leavers only to those who manage employees', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [leaver] = await tx<{ name: string }[]>`
        select u.name from employees e join users u on u.id = e.user_id
        where e.status = 'exited' and e.archived_at is null order by u.name limit 1`;
      const asRahul = await tx<
        Person[]
      >`select name, exited, matched_skill from search_people(${rahulUser}, ${leaver!.name}, 5)`;
      const asHr = await tx<
        Person[]
      >`select name, exited, matched_skill from search_people(${hrUser}, ${leaver!.name}, 5)`;
      return { leaver: leaver!.name, asRahul, asHr };
    });
    expect(names(result.asRahul)).not.toContain(result.leaver);
    expect(result.asHr.find((r) => r.name === result.leaver)?.exited).toBe(true);
  });
});

type Rec = { kind: string; code: string | null; title: string; mine: boolean };

describe('record search', () => {
  it('finds tickets and assets only where the pages would show them', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [others] = await tx<{ ref: string }[]>`
        select helpdesk_ref(t.team, t.number) as ref from tickets t
        join employees e on e.id = t.requester_id
        where t.team = 'it' and e.user_id <> ${rahulUser} limit 1`;
      const [itUser] = await tx<{ id: string }[]>`
        select u.id from users u join user_roles ur on ur.user_id = u.id
        join roles r on r.id = ur.role_id where r.key = 'it' limit 1`;
      const q = (user: string, text: string) =>
        tx<Rec[]>`select kind, code, title, mine from search_records(${user}, ${text}, 10)`;
      return {
        ref: others!.ref,
        rahulTicket: await q(rahulUser, others!.ref),
        itTicket: await q(itUser!.id, others!.ref),
        rahulAssets: await q(rahulUser, 'lt-'),
        hrAssets: await q(hrUser, 'lt-'),
        policy: await q(rahulUser, 'travel'),
      };
    });
    expect(result.rahulTicket).toEqual([]);
    expect(result.itTicket.map((r) => r.code)).toContain(result.ref);
    expect(result.rahulAssets.every((r) => r.mine)).toBe(true);
    expect(result.hrAssets.length).toBeGreaterThan(result.rahulAssets.length);
    // "travel" also finds the knowledge base article on travel expenses, after the policy.
    expect(result.policy.map((r) => r.kind)).toEqual(['policy', 'article']);
  });

  it('suggests only what is waiting', async () => {
    const rows = await inRollback(
      owner,
      (tx) => tx<{ key: string; count: number }[]>`select * from search_suggestions(${hrUser})`,
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.count > 0)).toBe(true);
  });
});

describe('recent', () => {
  it('keeps the last 8, newest first, without repeats', async () => {
    const result = await inRollback(owner, async (tx) => {
      await tx`delete from search_recent where user_id = ${rahulUser}`;
      for (let i = 1; i <= 10; i += 1) {
        await tx`select search_recent_add(${rahulUser}, 'page', ${`page-${i}`}, null, null, null)`;
      }
      await tx`select search_recent_add(${rahulUser}, 'page', 'page-5', null, null, null)`;
      return tx<{ ref: string }[]>`select ref from search_recent_list(${rahulUser})`;
    });
    expect(result.map((r) => r.ref)).toEqual([
      'page-5',
      'page-10',
      'page-9',
      'page-8',
      'page-7',
      'page-6',
      'page-4',
      'page-3',
    ]);
  });
});

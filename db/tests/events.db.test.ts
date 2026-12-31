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

const create = async (
  tx: postgres.TransactionSql,
  o: { capacity?: number | null; mode?: string; url?: string | null; replyBy?: string | null } = {},
) => {
  const [office] = await tx<{ id: string }[]>`select id from locations order by name limit 1`;
  const [row] = await tx<{ id: string }[]>`
    select * from ev_save(${hrUser}, null, 'Lunch', 'Food', now() + interval '3 days',
      now() + interval '3 days 2 hours', ${o.replyBy ?? null}, ${o.mode ?? 'in_person'},
      ${office!.id}, 'Terrace', ${o.url ?? null}, ${o.capacity === undefined ? 1 : o.capacity},
      true, '[]', false)`;
  return row!.id;
};

const answer = (tx: postgres.TransactionSql, user: string, id: string, a: string) =>
  tx<
    { has_place: boolean; place: number | null }[]
  >`select * from ev_answer(${user}, ${id}, ${a}, null)`;

beforeAll(async () => {
  [rahulUser, hrUser, arjunUser] = await Promise.all([
    userIdOf(PEOPLE.employee),
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.manager),
  ]);
});

afterAll(closeAll);

describe('events', () => {
  it('puts Going beyond the limit in line, and moves the line up', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await create(tx, { capacity: 1 });
      const [first] = await answer(tx, rahulUser, id, 'going');
      const [second] = await answer(tx, arjunUser, id, 'going');
      await answer(tx, rahulUser, id, 'no');
      const [arjun] = await tx<{ has_place: boolean }[]>`
        select has_place from ev_list(${arjunUser}, 'upcoming') where id = ${id}`;
      const told = await tx<{ type: string }[]>`
        select type from notifications where user_id = ${arjunUser} and type = 'event.place'`;
      return { first, second, arjun, told };
    });
    expect(result.first).toEqual({ has_place: true, place: 1 });
    expect(result.second).toEqual({ has_place: false, place: 2 });
    expect(result.arjun).toEqual({ has_place: true });
    expect(result.told).toHaveLength(1);
  });

  it('shows the meeting link only to people with a place', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await create(tx, {
        mode: 'online',
        url: 'https://meet.example/abc',
        capacity: null,
      });
      const link = (user: string) =>
        tx<
          { meeting_url: string | null }[]
        >`select meeting_url from ev_list(${user}, 'upcoming') where id = ${id}`;
      const before = await link(rahulUser);
      await answer(tx, rahulUser, id, 'going');
      const after = await link(rahulUser);
      return { before, after };
    });
    expect(result.before).toEqual([{ meeting_url: null }]);
    expect(result.after).toEqual([{ meeting_url: 'https://meet.example/abc' }]);
  });

  it('checks the rules', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [office] = await tx<{ id: string }[]>`select id from locations limit 1`;
      const save = (
        sp: postgres.TransactionSql,
        user: string,
        mode: string,
        url: string | null,
        loc: string | null,
      ) =>
        sp`select * from ev_save(${user}, null, 'X', '', now() + interval '1 day', now() + interval '1 day 1 hour',
          null, ${mode}, ${loc}, null, ${url}, null, true, '[]', false)`;
      const closedId = await create(tx, { replyBy: '2000-01-01' });
      const id = await create(tx);
      await tx`select ev_cancel(${hrUser}, ${id})`;
      return {
        notAllowed: await ruleOf(tx, (sp) => save(sp, rahulUser, 'in_person', null, office!.id)),
        needsLink: await ruleOf(tx, (sp) => save(sp, hrUser, 'online', null, null)),
        needsOffice: await ruleOf(tx, (sp) => save(sp, hrUser, 'in_person', null, null)),
        closed: await ruleOf(tx, (sp) => answer(sp, rahulUser, closedId, 'going')),
        cancelled: await ruleOf(tx, (sp) => answer(sp, rahulUser, id, 'going')),
      };
    });
    expect(result.notAllowed).toBe('forbidden');
    expect(result.needsLink).toBe('needs_link');
    expect(result.needsOffice).toBe('needs_office');
    expect(result.cancelled).toBe('cancelled');
    expect(result.closed).toBe('replies_closed');
  });

  it('sends invites once, and tells people who answered when it moves', async () => {
    const result = await inRollback(owner, async (tx) => {
      const id = await create(tx, { capacity: null });
      const [a] = await tx<{ sent: number }[]>`select * from job_events_send()`;
      const [b] = await tx<{ sent: number }[]>`select * from job_events_send()`;
      await answer(tx, rahulUser, id, 'maybe');
      const [office] = await tx<{ id: string }[]>`select id from locations order by name limit 1`;
      await tx`select * from ev_save(${hrUser}, ${id}, 'Lunch', 'Food', now() + interval '4 days',
        now() + interval '4 days 2 hours', null, 'in_person', ${office!.id}, 'Terrace', null, null, true, '[]', false)`;
      const invites =
        await tx`select 1 from notifications where user_id = ${rahulUser} and type = 'event.invite'
        and ref = ${`event:${id}:${rahulUser}`}`;
      const changed =
        await tx`select 1 from notifications where user_id = ${rahulUser} and type = 'event.changed'`;
      return { a, b, invites: invites.length, changed: changed.length };
    });
    expect(result.a!.sent).toBeGreaterThanOrEqual(1);
    expect(result.b!.sent).toBe(0);
    expect(result.invites).toBe(1);
    expect(result.changed).toBe(1);
  });
});

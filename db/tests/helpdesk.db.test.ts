import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, employeeIdOf, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

let itUser: string;
let sameerUser: string;
let hrUser: string;
let rahulUser: string;
let nehaUser: string;
let rahul: string;
let sameer: string;
let deepika: string;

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

const categoryOf = async (tx: postgres.TransactionSql, team: string, key: string) => {
  const [row] = await tx<
    { id: string }[]
  >`select id from ticket_categories where team = ${team}::ticket_team and key = ${key}`;
  return row!.id;
};

/** Empties the helpdesk and starts every team's numbers at 0. */
const arrange = async (tx: postgres.TransactionSql) => {
  await tx`delete from tickets`;
  await tx`update ticket_counters set last = 0`;
};

const raise = async (
  tx: postgres.TransactionSql,
  actor: string,
  team = 'it',
  key = 'network',
  files = '[]',
) =>
  tx<{ ticket_id: string; ref: string; notify: { email: string }[] }[]>`
    select ticket_id, ref, notify from helpdesk_create(${actor}, ${team}::ticket_team, ${await categoryOf(tx, team, key)},
      'normal', 'VPN drops', 'Every few minutes', null, ${tx.json(JSON.parse(files))})`;

beforeAll(async () => {
  [itUser, sameerUser, hrUser, rahulUser, nehaUser, rahul, sameer, deepika] = await Promise.all([
    userIdOf('vikram.singh@lumen.example'),
    userIdOf('sameer.khan@lumen.example'),
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.employee),
    userIdOf('neha.gupta@lumen.example'),
    employeeIdOf('LUM014'),
    employeeIdOf('LUM024'),
    employeeIdOf('LUM022'),
  ]);
});

afterAll(closeAll);

describe('helpdesk', () => {
  it('numbers tickets per team and names the team to email, not the person who raised it', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [a] = await raise(tx, rahulUser);
      const [b] = await raise(tx, rahulUser);
      const [c] = await raise(tx, rahulUser, 'facilities', 'electrical');
      const mismatch = await ruleOf(
        tx,
        async (sp) =>
          sp`select * from helpdesk_create(${rahulUser}, 'hr', ${await categoryOf(sp, 'it', 'network')},
           'normal', 'x', 'y', null, '[]'::jsonb)`,
      );
      return {
        refs: [a!.ref, b!.ref, c!.ref],
        itMail: a!.notify.map((n) => n.email),
        facMail: c!.notify.map((n) => n.email),
        mismatch,
      };
    });
    expect(result.refs).toEqual(['IT-001', 'IT-002', 'FAC-001']);
    expect(result.itMail).toEqual([
      'lakshmi.venkat@lumen.example',
      'sameer.khan@lumen.example',
      'vikram.singh@lumen.example',
    ]);
    expect(result.facMail).toEqual(['deepika.krishnan@lumen.example']);
    expect(result.mismatch).toBe('category_invalid');
  });

  it('lets only the person and the team see a ticket, and hides internal notes from the person', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [t] = await raise(tx, rahulUser);
      const id = t!.ticket_id;
      await tx`select * from helpdesk_reply(${sameerUser}, ${id}, 'note', 'Check the router', null, '[]'::jsonb)`;
      const seen = async (actor: string) =>
        (await tx`select id from helpdesk_get(${actor}, ${id})`).length;
      const messages = async (actor: string) =>
        (await tx<{ kind: string }[]>`select kind from helpdesk_messages(${actor}, ${id})`).map(
          (m) => m.kind,
        );
      return {
        rahul: await seen(rahulUser),
        it: await seen(itUser),
        hr: await seen(hrUser),
        neha: await seen(nehaUser),
        rahulMessages: await messages(rahulUser),
        itMessages: await messages(itUser),
        noteByRahul: await ruleOf(
          tx,
          (sp) =>
            sp`select * from helpdesk_reply(${rahulUser}, ${id}, 'note', 'sneaky', null, '[]'::jsonb)`,
        ),
        hrReply: await ruleOf(
          tx,
          (sp) =>
            sp`select * from helpdesk_reply(${hrUser}, ${id}, 'reply', 'hi', null, '[]'::jsonb)`,
        ),
      };
    });
    expect(result).toMatchObject({ rahul: 1, it: 1, hr: 0, neha: 0 });
    expect(result.rahulMessages).toEqual(['reply']);
    expect(result.itMessages).toEqual(['reply', 'note']);
    expect(result.noteByRahul).toBe('not_found');
    expect(result.hrReply).toBe('not_found');
  });

  it('picks up a ticket on the first reply, waits on the person, and goes back to the team when they answer', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [t] = await raise(tx, rahulUser);
      const id = t!.ticket_id;
      const [asked] = await tx<
        { status: string; to_requester: boolean; notify: { email: string }[] }[]
      >`
        select status, to_requester, notify from helpdesk_reply(${sameerUser}, ${id}, 'reply', 'Which router?', 'waiting', '[]'::jsonb)`;
      const [after] = await tx<{ assignee_id: string; first_replied_at: Date | null }[]>`
        select assignee_id, first_replied_at from tickets where id = ${id}`;
      const [answered] = await tx<{ status: string; notify: { email: string }[] }[]>`
        select status, notify from helpdesk_reply(${rahulUser}, ${id}, 'reply', 'A TP-Link', null, '[]'::jsonb)`;
      return { asked, after, answered };
    });
    expect(result.asked).toMatchObject({ status: 'waiting', to_requester: true });
    expect(result.asked!.notify.map((n) => n.email)).toEqual(['rahul.verma@lumen.example']);
    expect(result.after!.assignee_id).toBe(sameer);
    expect(result.after!.first_replied_at).not.toBeNull();
    expect(result.answered).toMatchObject({ status: 'in_progress' });
    expect(result.answered!.notify.map((n) => n.email)).toEqual(['sameer.khan@lumen.example']);
  });

  it('lets the team assign within the team, resolve (telling the person) and records what changed', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [t] = await raise(tx, rahulUser);
      const id = t!.ticket_id;
      const outsider = await ruleOf(
        tx,
        (sp) => sp`select * from helpdesk_update(${itUser}, ${id}, null, null, null, ${deepika})`,
      );
      await tx`select * from helpdesk_update(${itUser}, ${id}, null, 'high', null, ${sameer})`;
      const [resolved] = await tx<{ resolved: boolean; notify: { email: string }[] }[]>`
        select resolved, notify from helpdesk_update(${itUser}, ${id}, 'resolved', null, null, null)`;
      const events = await tx<
        { kind: string }[]
      >`select kind from helpdesk_events(${itUser}, ${id}) order by created_at`;
      const byRahul = await ruleOf(
        tx,
        (sp) => sp`select * from helpdesk_update(${rahulUser}, ${id}, 'open', null, null, null)`,
      );
      return { outsider, resolved, events: events.map((e) => e.kind), byRahul };
    });
    expect(result.outsider).toBe('assignee_not_in_team');
    expect(result.resolved).toMatchObject({ resolved: true });
    expect(result.resolved!.notify.map((n) => n.email)).toEqual(['rahul.verma@lumen.example']);
    expect(result.events).toEqual(
      expect.arrayContaining(['created', 'assigned', 'priority', 'status']),
    );
    expect(result.byRahul).toBe('Not allowed: helpdesk.it');
  });

  it('attaches only your own pending uploads, and serves note files to the team only', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [mine] = await tx<{ id: string }[]>`
        insert into uploads (owner_id, storage_key, content_type) values (${rahul}, 'helpdesk/a.png', 'image/png') returning id`;
      const [theirs] = await tx<{ id: string }[]>`
        insert into uploads (owner_id, storage_key, content_type) values (${sameer}, 'helpdesk/b.txt', 'text/plain') returning id`;
      const stolen = await ruleOf(tx, (sp) =>
        raise(
          sp,
          rahulUser,
          'it',
          'network',
          JSON.stringify([{ upload_id: theirs!.id, name: 'b.txt', size: 3 }]),
        ),
      );
      const [t] = await raise(
        tx,
        rahulUser,
        'it',
        'network',
        JSON.stringify([{ upload_id: mine!.id, name: '../shot.png', size: 2048 }]),
      );
      await tx`select * from helpdesk_reply(${sameerUser}, ${t!.ticket_id}, 'note', 'log', null,
               ${tx.json([{ upload_id: theirs!.id, name: 'log.txt', size: 3 }])})`;
      const files = await tx<{ id: string; file_name: string; kind: string }[]>`
        select x.id, x.file_name, m.kind from ticket_attachments x join ticket_messages m on m.id = x.message_id
        order by m.created_at`;
      const can = async (actor: string, id: string) =>
        (await tx`select storage_key from helpdesk_attachment(${actor}, ${id})`).length;
      return {
        stolen,
        names: files.map((f) => f.file_name),
        rahulReply: await can(rahulUser, files[0]!.id),
        rahulNote: await can(rahulUser, files[1]!.id),
        itNote: await can(itUser, files[1]!.id),
        hrReply: await can(hrUser, files[0]!.id),
      };
    });
    expect(result.stolen).toBe('invalid_upload');
    expect(result.names).toEqual(['.._shot.png', 'log.txt']);
    expect(result).toMatchObject({ rahulReply: 1, rahulNote: 0, itNote: 1, hrReply: 0 });
  });
});

describe('helpdesk due times, ratings, handovers and the report', () => {
  it('stops the fix clock while waiting on the person, and marks a late fix', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [t] = await raise(tx, rahulUser);
      const id = t!.ticket_id;
      // Opened 4 days ago (normal: fix due in 3 days); waited on Rahul for 2 days of it.
      await tx`update tickets set created_at = now() - interval '4 days' where id = ${id}`;
      await tx`update tickets set status = 'waiting', assignee_id = ${sameer} where id = ${id}`;
      await tx`update tickets set waiting_since = now() - interval '2 days' where id = ${id}`;
      await tx`update tickets set status = 'in_progress' where id = ${id}`;
      const [paused] = await tx<{ paused_seconds: number; waiting_since: Date | null }[]>`
        select paused_seconds, waiting_since from tickets where id = ${id}`;
      await tx`update tickets set status = 'resolved', resolved_at = now() where id = ${id}`;
      const [onTime] = await tx<
        { fixed_late: boolean }[]
      >`select fixed_late from tickets where id = ${id}`;
      await tx`update tickets set status = 'in_progress', resolved_at = null, paused_seconds = 0 where id = ${id}`;
      await tx`update tickets set status = 'resolved', resolved_at = now() where id = ${id}`;
      const [late] = await tx<
        { fixed_late: boolean }[]
      >`select fixed_late from tickets where id = ${id}`;
      return { paused, onTime, late };
    });
    expect(result.paused!.paused_seconds).toBeGreaterThanOrEqual(2 * 86400 - 5);
    expect(result.paused!.waiting_since).toBeNull();
    expect(result.onTime!.fixed_late).toBe(false);
    expect(result.late!.fixed_late).toBe(true);
  });

  it('lets only the person reopen a resolved ticket, and rate it until a week after it closes', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [t] = await raise(tx, rahulUser);
      const id = t!.ticket_id;
      const early = await ruleOf(
        tx,
        (sp) => sp`select helpdesk_rate(${rahulUser}, ${id}, 5, null)`,
      );
      await tx`select * from helpdesk_reply(${sameerUser}, ${id}, 'reply', 'Done', 'resolved', '[]'::jsonb)`;
      const byIt = await ruleOf(tx, (sp) => sp`select * from helpdesk_reopen(${itUser}, ${id})`);
      const [reopened] = await tx<
        { notify: { email: string }[] }[]
      >`select notify from helpdesk_reopen(${rahulUser}, ${id})`;
      const [status] = await tx<{ status: string }[]>`select status from tickets where id = ${id}`;
      await tx`update tickets set status = 'closed', closed_at = now() - interval '3 days' where id = ${id}`;
      await tx`select helpdesk_rate(${rahulUser}, ${id}, 4, 'Quick')`;
      const [rated] = await tx<
        { rating: number; rating_comment: string }[]
      >`select rating, rating_comment from tickets where id = ${id}`;
      await tx`update tickets set closed_at = now() - interval '8 days' where id = ${id}`;
      const tooLate = await ruleOf(
        tx,
        (sp) => sp`select helpdesk_rate(${rahulUser}, ${id}, 2, null)`,
      );
      return {
        early,
        byIt,
        reopenMail: reopened!.notify.map((n) => n.email),
        status,
        rated,
        tooLate,
      };
    });
    expect(result.early).toBe('cannot_rate');
    expect(result.byIt).toBe('not_requester');
    expect(result.reopenMail).toEqual(['sameer.khan@lumen.example']);
    expect(result.status!.status).toBe('in_progress');
    expect(result.rated).toEqual({ rating: 4, rating_comment: 'Quick' });
    expect(result.tooLate).toBe('cannot_rate');
  });

  it("hands a ticket to another team with that team's next number, and the old team loses it", async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [t] = await raise(tx, rahulUser);
      const id = t!.ticket_id;
      await tx`select * from helpdesk_update(${itUser}, ${id}, null, null, null, ${sameer})`;
      const same = await ruleOf(
        tx,
        async (sp) =>
          sp`select * from helpdesk_move(${itUser}, ${id}, 'it', ${await categoryOf(sp, 'it', 'other')}, null)`,
      );
      const [moved] = await tx<{ ref: string; old_ref: string; notify: { email: string }[] }[]>`
        select ref, old_ref, notify from helpdesk_move(${itUser}, ${id}, 'finance',
          ${await categoryOf(tx, 'finance', 'reimbursements')}, 'Expense question')`;
      const [after] = await tx<{ status: string; assignee_id: string | null }[]>`
        select status, assignee_id from tickets where id = ${id}`;
      const itSees = (await tx`select id from helpdesk_get(${itUser}, ${id})`).length;
      const priyaSees = (
        await tx`select id from helpdesk_get(${await userIdOf('priya.nair@lumen.example')}, ${id})`
      ).length;
      return { same, moved, after, itSees, priyaSees };
    });
    expect(result.same).toBe('same_team');
    expect(result.moved).toMatchObject({ ref: 'FIN-001', old_ref: 'IT-001' });
    expect(result.moved!.notify.map((n) => n.email)).toContain('gaurav.mehta@lumen.example');
    expect(result.after).toEqual({ status: 'open', assignee_id: null });
    expect(result).toMatchObject({ itSees: 0, priyaSees: 1 });
  });

  it('closes tickets resolved over a week ago, and only those', async () => {
    const result = await inRollback(owner, async (tx) => {
      await arrange(tx);
      const [old] = await raise(tx, rahulUser);
      const [fresh] = await raise(tx, rahulUser);
      for (const [id, ago] of [
        [old!.ticket_id, '8 days'],
        [fresh!.ticket_id, '2 days'],
      ] as const) {
        await tx`update tickets set status = 'resolved', resolved_at = now() - ${ago}::interval where id = ${id}`;
      }
      const [run] = await tx<
        { closed: number }[]
      >`select closed from job_close_resolved_tickets(now())`;
      const rows = await tx<{ id: string; status: string }[]>`select id, status from tickets`;
      return {
        run,
        statuses: Object.fromEntries(
          rows.map((r) => [r.id === old!.ticket_id ? 'old' : 'fresh', r.status]),
        ),
      };
    });
    expect(result.run!.closed).toBe(1);
    expect(result.statuses).toEqual({ old: 'closed', fresh: 'resolved' });
  });

  it('shows HR every team in the report, an IT person only IT, and an employee nothing', async () => {
    const result = await inRollback(owner, async (tx) => {
      const teams = async (actor: string) =>
        (await tx<{ team: string }[]>`select team from helpdesk_report(${actor}, 30)`).map(
          (r) => r.team,
        );
      return {
        hr: await teams(hrUser),
        it: await teams(itUser),
        rahul: await ruleOf(tx, (sp) => sp`select * from helpdesk_report(${rahulUser}, 30)`),
      };
    });
    expect(result.hr).toEqual(['it', 'hr', 'finance', 'facilities']);
    expect(result.it).toEqual(['it']);
    expect(result.rahul).toBe('Not allowed: helpdesk.report');
  });
});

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

/** The n-th working day after today that isn't a Hyderabad holiday (1 = the next one). */
const workday = async (tx: postgres.TransactionSql, n: number) => {
  const [row] = await tx<{ d: string }[]>`
    select d::date::text as d from generate_series(att_local_today() + 1, att_local_today() + 30, interval '1 day') d
    where extract(isodow from d) <= 5
      and not exists (select 1 from holidays h where h.date = d::date and not h.is_optional
                      and (h.location_id is null or h.location_id = (select id from locations where name = 'Hyderabad')))
    order by d offset ${n - 1} limit 1`;
  return row!.d;
};

const desk = async (tx: postgres.TransactionSql, name: string) => {
  const [row] = await tx<{ id: string }[]>`
    select s.id from booking_spaces s join booking_floors f on f.id = s.floor_id
    where f.name = 'Floor 3' and s.name = ${name}`;
  return row!.id;
};

const book = (
  tx: postgres.TransactionSql,
  user: string,
  space: string,
  day: string,
  part = 'day',
  weekdays: number[] | null = null,
  until: string | null = null,
) =>
  tx<{ result: { booked: string[]; skipped: { day: string; why: string }[] } }[]>`
    select * from bk_book_desk(${user}, ${space}, ${day}::date, ${part}, ${weekdays}::int[], ${until}::date)`;

beforeAll(async () => {
  [rahulUser, hrUser, arjunUser] = await Promise.all([
    userIdOf(PEOPLE.employee),
    userIdOf(PEOPLE.hr),
    userIdOf(PEOPLE.manager),
  ]);
});

afterAll(closeAll);

describe('booking a desk', () => {
  it('keeps one person per desk and one desk per person, half days apart', async () => {
    const result = await inRollback(owner, async (tx) => {
      const day = await workday(tx, 3);
      const [d1, d2, d24, d22] = await Promise.all([
        desk(tx, 'D-01'),
        desk(tx, 'D-04'),
        desk(tx, 'D-24'),
        desk(tx, 'D-22'),
      ]);
      await tx`delete from bookings where day = ${day}::date and employee_id in
        (select id from employees where user_id in (${rahulUser}, ${hrUser}, ${arjunUser}))`;
      const [far] = await tx<{ d: string }[]>`select (att_local_today() + 15)::text as d`;
      return {
        first: await ruleOf(tx, (sp) => book(sp, rahulUser, d1, day)),
        taken: await ruleOf(tx, (sp) => book(sp, hrUser, d1, day)),
        second: await ruleOf(tx, (sp) => book(sp, rahulUser, d2, day, 'am')),
        morning: await ruleOf(tx, (sp) => book(sp, hrUser, d2, day, 'am')),
        afternoon: await ruleOf(tx, (sp) => book(sp, arjunUser, d2, day, 'pm')),
        tooFar: await ruleOf(tx, (sp) => book(sp, hrUser, d2, far!.d)),
        blocked: await ruleOf(tx, (sp) => book(sp, hrUser, d24, day)),
        teamOnly: await ruleOf(tx, (sp) => book(sp, rahulUser, d22, day)),
      };
    });
    expect(result).toEqual({
      first: 'ok',
      taken: 'taken',
      second: 'already_booked',
      morning: 'ok',
      afternoon: 'ok',
      tooFar: 'out_of_range',
      blocked: 'blocked',
      teamOnly: 'team_only',
    });
  });

  it('books a repeating series, skipping days that are taken, and cancels the rest of it', async () => {
    const result = await inRollback(owner, async (tx) => {
      const [first, second, third] = [
        await workday(tx, 1),
        await workday(tx, 2),
        await workday(tx, 3),
      ];
      const d6 = await desk(tx, 'D-06');
      await tx`delete from bookings where space_id = ${d6}`;
      await tx`delete from bookings where employee_id = (select id from employees where user_id = ${hrUser})
               and day between ${first}::date and ${third}::date`;
      // The demo seed may have booked Arjun somewhere that day: one desk per person.
      await tx`delete from bookings where employee_id = (select id from employees where user_id = ${arjunUser})
               and day = ${second}::date`;
      await book(tx, arjunUser, d6, second);
      const [{ result: series } = { result: { booked: [], skipped: [] } }] = await book(
        tx,
        hrUser,
        d6,
        first,
        'day',
        [1, 2, 3, 4, 5],
        third,
      );
      const [firstBooking] = await tx<{ id: string }[]>`
        select b.id from bookings b join employees e on e.id = b.employee_id
        where e.user_id = ${hrUser} and b.space_id = ${d6} and b.day = ${first}::date`;
      const [{ cancelled } = { cancelled: 0 }] = await tx<{ cancelled: number }[]>`
        select * from bk_cancel(${hrUser}, ${firstBooking!.id}, true)`;
      return { series, cancelled };
    });
    expect(result.series.booked.length).toBeGreaterThanOrEqual(2);
    expect(result.series.skipped).toContainEqual({ day: expect.any(String), why: 'taken' });
    expect(result.cancelled).toBe(result.series.booked.length);
  });
});

describe('check-in and release', () => {
  it('reminds at 9:30 and releases what is not checked in by 10:30', async () => {
    const result = await inRollback(owner, async (tx) => {
      const day = await workday(tx, 4);
      const d8 = await desk(tx, 'D-08');
      await tx`delete from bookings where day = ${day}::date and (space_id = ${d8} or employee_id =
               (select id from employees where user_id = ${hrUser}))`;
      await book(tx, hrUser, d8, day);
      const at = (time: string) =>
        tx`select * from job_booking_run((${day}::date + ${time}::time) at time zone 'Asia/Kolkata')`;
      await at('09:00');
      const status = async () => {
        const [row] = await tx<{ status: string; reminded: boolean }[]>`
          select status, reminded_at is not null as reminded from bookings
          where space_id = ${d8} and day = ${day}::date`;
        return row;
      };
      const before = await status();
      await at('09:35');
      const reminded = await status();
      await at('10:31');
      const released = await status();
      const [told] = await tx<{ n: number }[]>`
        select count(*)::int as n from notifications n join employees e on e.user_id = n.user_id
        where e.user_id = ${hrUser} and n.type in ('booking.checkin', 'booking.released')
          and n.created_at > now() - interval '1 minute'`;
      return { before, reminded, released, told: told!.n };
    });
    expect(result.before).toEqual({ status: 'booked', reminded: false });
    expect(result.reminded).toEqual({ status: 'booked', reminded: true });
    expect(result.released!.status).toBe('released');
    expect(result.told).toBeGreaterThanOrEqual(1);
  });
});

describe('who sees whom', () => {
  it('names only people in the same team or department on the plan', async () => {
    const rows = await inRollback(owner, async (tx) => {
      const [floor] = await tx<
        { id: string }[]
      >`select id from booking_floors where name = 'Floor 3'`;
      return tx<{ name: string; bookings: { name: string | null; near: boolean }[] }[]>`
        select name, bookings from bk_floor(${rahulUser}, ${floor!.id},
          (select min(b.day) from bookings b join booking_spaces s on s.id = b.space_id
           where s.name = 'D-11' and b.day >= att_local_today()))
        where name in ('D-05', 'D-11')`;
    });
    const byDesk = Object.fromEntries(rows.map((r) => [r.name, r.bookings[0]]));
    // D-05: Sameer (IT); D-11: Farhan, in Rahul's team.
    expect(byDesk['D-05']?.name ?? null).toBeNull();
    expect(byDesk['D-11']).toMatchObject({ name: 'Farhan Sheikh', near: true });
  });
});

const room = async (tx: postgres.TransactionSql, name: string) => {
  const [row] = await tx<
    { id: string }[]
  >`select id from booking_spaces where kind = 'room' and name = ${name}`;
  return row!.id;
};

const bookRoom = (
  tx: postgres.TransactionSql,
  user: string,
  space: string,
  day: string,
  from: number,
  to: number,
  until: string | null = null,
) =>
  tx<{ result: { booked: string[]; skipped: { day: string; why: string }[] } }[]>`
    select * from bk_book_room(${user}, ${space}, ${day}::date, ${from}, ${to}, 'Planning', ${until}::date)`;

describe('booking a room', () => {
  it('books free times in 15-minute steps, never over another meeting', async () => {
    await inRollback(owner, async (tx) => {
      const day = await workday(tx, 2);
      const neem = await room(tx, 'Neem');
      await tx`delete from bookings where space_id = ${neem} and day = ${day}::date`;
      expect(await ruleOf(tx, (sp) => bookRoom(sp, rahulUser, neem, day, 600, 610))).toBe(
        'invalid_time',
      );
      expect(await ruleOf(tx, (sp) => bookRoom(sp, rahulUser, neem, day, 420, 480))).toBe(
        'invalid_time',
      );
      expect(await ruleOf(tx, (sp) => bookRoom(sp, rahulUser, neem, day, 600, 660))).toBe('ok');
      // Back to back is fine; overlapping isn't.
      expect(await ruleOf(tx, (sp) => bookRoom(sp, arjunUser, neem, day, 660, 720))).toBe('ok');
      expect(await ruleOf(tx, (sp) => bookRoom(sp, hrUser, neem, day, 645, 675))).toBe('taken');

      // Others outside the team and department see that it's taken, not what or by whom.
      const [mine] = await tx<{ bookings: { title: string | null; mine: boolean }[] }[]>`
        select bookings from bk_rooms(${rahulUser}, (select id from locations where name = 'Hyderabad'), ${day}::date)
        where name = 'Neem'`;
      expect(mine!.bookings.find((b) => b.mine)?.title).toBe('Planning');
    });
  });

  it('repeats every week on that weekday, skipping weeks that clash', async () => {
    await inRollback(owner, async (tx) => {
      const day = await workday(tx, 1);
      const neem = await room(tx, 'Neem');
      const [later] = await tx<{ d: string }[]>`select (${day}::date + 7)::text as d`;
      const [until] = await tx<{ d: string }[]>`select (${day}::date + 14)::text as d`;
      await tx`delete from bookings where space_id = ${neem} and day >= ${day}::date`;
      await bookRoom(tx, arjunUser, neem, later!.d, 900, 960);
      const [row] = await bookRoom(tx, rahulUser, neem, day, 900, 960, until!.d);
      const result = row!.result;
      expect(result.booked.length + result.skipped.length).toBe(3);
      expect(result.skipped).toContainEqual({ day: later!.d, why: 'taken' });
    });
  });
});

describe('setting up floors', () => {
  it('lets only Facilities and admins lay out desks, inside the floor and apart', async () => {
    await inRollback(owner, async (tx) => {
      const facilities = await userIdOf('deepika.krishnan@lumen.example');
      const [floor] = await tx<{ id: string; width: number }[]>`
        select id, width from booking_floors where name = 'Floor 2'`;
      const save = (sp: postgres.TransactionSql, user: string, p: Record<string, unknown>) =>
        sp`select * from bk_space_save(${user}, ${sp.json({ floorId: floor!.id, kind: 'desk', features: [], ...p })})`;
      expect(
        await ruleOf(tx, (sp) => save(sp, rahulUser, { name: 'E-99', x: 30, y: 20, w: 3, h: 3 })),
      ).toBe('forbidden');
      expect(
        await ruleOf(tx, (sp) =>
          save(sp, facilities, { name: 'E-99', x: floor!.width - 2, y: 20, w: 3, h: 3 }),
        ),
      ).toBe('out_of_bounds');
      // E-01 sits at 16,2.
      expect(
        await ruleOf(tx, (sp) => save(sp, facilities, { name: 'E-99', x: 17, y: 3, w: 3, h: 3 })),
      ).toBe('overlap');
      expect(
        await ruleOf(tx, (sp) => save(sp, facilities, { name: 'e-01', x: 30, y: 20, w: 3, h: 3 })),
      ).toBe('name_taken');
      expect(
        await ruleOf(tx, (sp) => save(sp, facilities, { name: 'E-99', x: 30, y: 20, w: 3, h: 3 })),
      ).toBe('ok');
      expect(
        await ruleOf(
          tx,
          (sp) =>
            sp`select * from bk_floor_save(${facilities}, ${floor!.id}, null, 'Floor 2', 20, 28)`,
        ),
      ).toBe('too_small');
    });
  });

  it('blocking a desk cancels bookings then and tells the people', async () => {
    await inRollback(owner, async (tx) => {
      const facilities = await userIdOf('deepika.krishnan@lumen.example');
      const day = await workday(tx, 1);
      const d14 = await desk(tx, 'D-14');
      await tx`delete from bookings where space_id = ${d14} and day = ${day}::date`;
      await book(tx, rahulUser, d14, day);
      const [preview] = await tx<{ affected: number }[]>`
        select * from bk_block_preview(${facilities}, ${d14}, ${day}::date, ${day}::date)`;
      expect(preview!.affected).toBe(1);
      const [res] = await tx<{ cancelled: number }[]>`
        select * from bk_block_add(${facilities}, ${d14}, ${day}::date, ${day}::date, 'Chair repair')`;
      expect(res!.cancelled).toBe(1);
      const [n] = await tx<{ c: number }[]>`
        select count(*)::int as c from notifications
        where user_id = ${rahulUser} and type = 'booking.cancelled'`;
      expect(n!.c).toBe(1);
      expect(await ruleOf(tx, (sp) => book(sp, rahulUser, d14, day))).toBe('blocked');

      // Removing a desk with history keeps it off the plan and frees its name.
      await tx`select * from bk_space_remove(${facilities}, ${d14})`;
      const [left] = await tx<{ c: number }[]>`
        select count(*)::int as c from booking_spaces where name = 'D-14' and active`;
      expect(left!.c).toBe(0);
    });
  });
});

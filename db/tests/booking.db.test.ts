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

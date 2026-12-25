import type postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeAll, inRollback, owner, PEOPLE, userIdOf } from './db.helpers';

/** A joiner far enough ahead that "still to join" holds whenever the tests run. */
const START = '2099-02-02';
const BEFORE = '2099-01-20';
const AFTER = '2099-02-10';
const CIPHER = 'v1:c2VhbGVkLWJ5LXRoZS1hcHA=';

let hrUser: string;
let financeUser: string;
let rahulUser: string;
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

/** HR adds an engineer joining on START, who has accepted the invite (can sign in). */
const addJoiner = async (tx: postgres.TransactionSql) => {
  const [ids] = await tx<{ engineering: string; hyderabad: string; neha: string }[]>`
    select (select id from departments where name = 'Engineering') as engineering,
           (select id from locations where name = 'Hyderabad') as hyderabad,
           (select id from employees where emp_code = 'LUM009') as neha`;
  const [row] = await tx<{ employee_id: string }[]>`
    select employee_id from hr_create_employee(
      ${hrUser}, 'Tara Test', 'tara.test@lumen.example', 'Engineer', ${ids!.engineering},
      ${ids!.hyderabad}, ${ids!.neha}, ${START}, 'TST960', '{}', null, 7)`;
  const [user] = await tx<{ id: string }[]>`
    update users set status = 'active' where email = 'tara.test@lumen.example' returning id`;
  const [onb] = await tx<{ id: string }[]>`
    select id from onboardings where employee_id = ${row!.employee_id}`;
  return { employeeId: row!.employee_id, userId: user!.id, onboardingId: onb!.id };
};

const linkDone = async (tx: postgres.TransactionSql, onboardingId: string, link: string) => {
  const rows = await tx<{ done: boolean }[]>`
    select done_at is not null as done from onboarding_tasks
    where onboarding_id = ${onboardingId} and link = ${link}::onboarding_link`;
  return rows.map((r) => r.done);
};

const savePersonal = (
  sp: postgres.TransactionSql,
  actor: string,
  onboardingId: string,
  over: Partial<{ phone: string; born: string }> = {},
) =>
  sp`select onboarding_save_personal(${actor}, ${onboardingId}, ' 12 MG Road ', ${over.born ?? '1999-05-01'},
       ${over.phone ?? '+91 90000 11111'}, 'Asha', 'Mother', '+91 90000 22222', ${BEFORE})`;

beforeAll(async () => {
  [hrUser, financeUser, rahulUser, itUser] = await Promise.all([
    userIdOf(PEOPLE.hr),
    userIdOf('priya.nair@lumen.example'),
    userIdOf(PEOPLE.employee),
    userIdOf('vikram.singh@lumen.example'),
  ]);
});

afterAll(closeAll);

describe('the welcome page', () => {
  it('is all a joiner sees until their start date, and theirs alone', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      const only = async (actor: string, today: string) =>
        (
          await tx<{ welcome_only: boolean }[]>`
          select welcome_only from onboarding_welcome_only(${actor}, ${today})`
        )[0]!.welcome_only;
      return {
        before: await only(j.userId, BEFORE),
        after: await only(j.userId, AFTER),
        rahul: await only(rahulUser, BEFORE),
        welcome:
          await tx`select start_date::text, todos_total from onboarding_welcome(${j.userId}, ${BEFORE})`,
        notJoining: await tx`select 1 from onboarding_welcome(${rahulUser}, ${BEFORE})`,
        others: await ruleOf(
          tx,
          (sp) => sp`select * from onboarding_details(${rahulUser}, ${j.onboardingId})`,
        ),
      };
    });
    expect(result.before).toBe(true);
    expect(result.after).toBe(false);
    expect(result.rahul).toBe(false);
    expect(result.welcome[0]).toMatchObject({ start_date: START });
    expect(result.notJoining).toEqual([]);
    expect(result.others).toBe('Not allowed: onboarding joiner');
  });
});

describe('details', () => {
  it('saves personal details, checks them, and ticks the to-do', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      const rules = [
        await ruleOf(tx, (sp) => savePersonal(sp, j.userId, j.onboardingId, { phone: 'call me' })),
        await ruleOf(tx, (sp) =>
          savePersonal(sp, j.userId, j.onboardingId, { born: '2090-01-01' }),
        ),
        await ruleOf(tx, (sp) => savePersonal(sp, rahulUser, j.onboardingId)),
      ];
      const before = await linkDone(tx, j.onboardingId, 'personal');
      await savePersonal(tx, j.userId, j.onboardingId);
      const [hrSees] = await tx<{ address: string; birth_date: Date; phone: string }[]>`
        select address, birth_date, phone from onboarding_details(${hrUser}, ${j.onboardingId})`;
      return { rules, before, after: await linkDone(tx, j.onboardingId, 'personal'), hrSees };
    });
    expect(result.rules).toEqual([
      'phone_invalid',
      'birth_date_invalid',
      'Not allowed: onboarding joiner',
    ]);
    expect(result.before).toEqual([false]);
    expect(result.after).toEqual([true]);
    expect(result.hrSees).toMatchObject({ address: '12 MG Road', phone: '+91 90000 11111' });
  });

  it('keeps the bank number encrypted, shows the last four, and lets only HR and Finance read the cipher', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      const save = (sp: postgres.TransactionSql, cipher: string, ifsc = 'hdfc0001234') =>
        sp`select onboarding_save_bank(${j.userId}, ${j.onboardingId}, 'Tara Test', ${cipher}, '4821', ${ifsc}, '')`;
      const rules = [
        await ruleOf(tx, (sp) => save(sp, '50100123454821')),
        await ruleOf(tx, (sp) => save(sp, CIPHER, 'HDFC123')),
      ];
      await save(tx, CIPHER);
      const details = (actor: string) =>
        tx<{ bank_last4: string; bank_ifsc: string; can_reveal_bank: boolean }[]>`
          select bank_last4, bank_ifsc, can_reveal_bank from onboarding_details(${actor}, ${j.onboardingId})`;
      const cipher = (sp: postgres.TransactionSql, actor: string) =>
        sp<
          { account_cipher: string }[]
        >`select account_cipher from onboarding_bank_cipher(${actor}, ${j.onboardingId})`;
      const [hrCipher] = await cipher(tx, hrUser);
      const [financeCipher] = await cipher(tx, financeUser);
      const logged = await tx<{ n: number }[]>`
        select count(*)::int as n from audit_log
        where action = 'bank_details.revealed' and entity_id = ${j.employeeId}`;
      return {
        rules,
        joiner: (await details(j.userId))[0],
        hr: (await details(hrUser))[0],
        hrCipher: hrCipher!.account_cipher,
        financeCipher: financeCipher!.account_cipher,
        joinerCipher: await ruleOf(tx, (sp) => cipher(sp, j.userId)),
        logged: logged[0]!.n,
        ticked: await linkDone(tx, j.onboardingId, 'bank'),
      };
    });
    expect(result.rules).toEqual(['account_invalid', 'ifsc_invalid']);
    expect(result.joiner).toEqual({
      bank_last4: '4821',
      bank_ifsc: 'HDFC0001234',
      can_reveal_bank: false,
    });
    expect(result.hr!.can_reveal_bank).toBe(true);
    expect(result.hrCipher).toBe(CIPHER);
    expect(result.financeCipher).toBe(CIPHER);
    expect(result.joinerCipher).toBe('Not allowed: bank_details.read');
    expect(result.logged).toBe(2);
    expect(result.ticked).toEqual([true]);
  });
});

describe('documents', () => {
  it('ticks the to-do once an ID proof and the contract are in, and unticks when one goes', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      const upload = async (key: string) => {
        const [u] = await tx<{ id: string }[]>`
          insert into uploads (owner_id, storage_key, content_type)
          values (${j.employeeId}, ${key}, 'application/pdf') returning id`;
        return u!.id;
      };
      const add = (sp: postgres.TransactionSql, actor: string, kind: string, uploadId: string) =>
        sp`select onboarding_add_documents(${actor}, ${j.onboardingId}, ${kind}::onboarding_document_kind,
             ${sp.json([{ upload_id: uploadId, name: 'pan/card.pdf', size: 2048 }])})`;
      const pan = await upload('onboarding/t-1.pdf');
      await add(tx, j.userId, 'id_proof', pan);
      const afterOne = await linkDone(tx, j.onboardingId, 'documents');
      const refused = await ruleOf(tx, (sp) => add(sp, j.userId, 'contract', pan));
      await add(tx, j.userId, 'contract', await upload('onboarding/t-2.pdf'));
      const afterBoth = await linkDone(tx, j.onboardingId, 'documents');
      const docs = await tx<{ id: string; kind: string; file_name: string }[]>`
        select id, kind::text, file_name from onboarding_document_list(${hrUser}, ${j.onboardingId})`;
      const opens = {
        hr: (await tx`select storage_key from onboarding_document(${hrUser}, ${docs[0]!.id})`)
          .length,
        rahul: (await tx`select storage_key from onboarding_document(${rahulUser}, ${docs[0]!.id})`)
          .length,
      };
      await tx`select onboarding_remove_document(${j.userId}, ${docs.find((d) => d.kind === 'contract')!.id})`;
      return {
        afterOne,
        refused,
        afterBoth,
        docs,
        opens,
        afterRemove: await linkDone(tx, j.onboardingId, 'documents'),
      };
    });
    expect(result.afterOne).toEqual([false]);
    expect(result.refused).toBe('invalid_upload');
    expect(result.afterBoth).toEqual([true]);
    expect(result.docs[0]).toMatchObject({ kind: 'id_proof', file_name: 'pan_card.pdf' });
    expect(result.opens).toEqual({ hr: 1, rahul: 0 });
    expect(result.afterRemove).toEqual([false]);
  });
});

describe('welcome kit', () => {
  it('turns desk extras into IT tasks, follows changes, and locks on day 1', async () => {
    const result = await inRollback(owner, async (tx) => {
      const j = await addJoiner(tx);
      const save = (
        sp: postgres.TransactionSql,
        extras: string[],
        today = BEFORE,
        laptop = 'macbook_pro_14',
      ) =>
        sp`select onboarding_save_kit(${j.userId}, ${j.onboardingId}, ${laptop}, 'm', 'us', ${extras}, '', ${today})`;
      const extraTasks = () =>
        tx<{ kit_item: string; owner: string; due_date: string; done: boolean }[]>`
          select kit_item, owner::text, due_date::text, done_at is not null as done
          from onboarding_tasks where onboarding_id = ${j.onboardingId} and kit_item is not null
          order by kit_item`;
      await save(tx, ['monitor', 'headset']);
      const first = await extraTasks();
      // IT hands over a monitor: the monitor's task ticks, not the headset's.
      const [monitor] = await tx<{ id: string }[]>`
        insert into assets (tag, kind, name, status) values ('AC-960', 'accessory', 'Dell 27" Monitor', 'in_stock')
        returning id`;
      await tx`select asset_assign(${itUser}, ${monitor!.id}, ${j.employeeId}, '2099-01-18', null, null, '2099-01-18')`;
      const afterAssign = await extraTasks();
      await save(tx, ['mouse']);
      const changed = await extraTasks();
      return {
        first,
        afterAssign,
        changed,
        kitDone: await linkDone(tx, j.onboardingId, 'kit'),
        rules: [
          await ruleOf(tx, (sp) => save(sp, [], AFTER)),
          await ruleOf(tx, (sp) => save(sp, [], BEFORE, 'commodore_64')),
          await ruleOf(tx, (sp) => save(sp, ['jetpack'])),
        ],
      };
    });
    expect(result.first).toEqual([
      { kit_item: 'headset', owner: 'it', due_date: '2099-01-31', done: false },
      { kit_item: 'monitor', owner: 'it', due_date: '2099-01-31', done: false },
    ]);
    expect(result.afterAssign.map((x) => [x.kit_item, x.done])).toEqual([
      ['headset', false],
      ['monitor', true],
    ]);
    // The headset's open task goes; the monitor's is done, so it stays.
    expect(result.changed.map((x) => x.kit_item)).toEqual(['monitor', 'mouse']);
    expect(result.kitDone).toEqual([true]);
    expect(result.rules).toEqual(['kit_locked', 'laptop_invalid', 'extras_invalid']);
  });
});

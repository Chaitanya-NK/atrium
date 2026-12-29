-- The joiner's welcome page, and what they send before day 1: personal details, bank details,
-- documents and the welcome kit. The joiner and HR read and change them; nobody else.

-- The viewer's own checklist, with their people (zero rows: they aren't joining).
create or replace function onboarding_welcome(p_actor_id uuid, p_today date)
returns table (
  onboarding_id uuid,
  person        jsonb,
  department    text,
  team          text,
  location      text,
  start_date    date,
  manager       jsonb,
  buddy         jsonb,
  hr            jsonb,
  hr_email      text,
  team_people   jsonb,
  team_size     integer,
  todos_total   integer,
  todos_done    integer
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
set jit = off
as $$
#variable_conflict use_column
declare
  v_me uuid := app_actor_employee(p_actor_id);
begin
  perform app_require_actor(p_actor_id);
  return query
  select o.id, app_person_card(e.id), d.name, tm.name, l.name, o.start_date,
         case when e.manager_id is not null then app_person_card(e.manager_id) end,
         case when o.buddy_id is not null then app_person_card(o.buddy_id) end,
         case when o.hr_id is not null then app_person_card(o.hr_id) end,
         hu.email,
         coalesce((select jsonb_agg(app_person_card(x.id) order by xu.name)
                   from (select m.id from employees m
                         where m.team_id = e.team_id and m.id <> e.id and m.status <> 'exited'
                         limit 8) x
                   join employees xe on xe.id = x.id
                   join users xu on xu.id = xe.user_id), '[]'::jsonb),
         (select count(*)::int from employees m
          where e.team_id is not null and m.team_id = e.team_id and m.status <> 'exited'),
         (select count(*)::int from onboarding_tasks t
          where t.onboarding_id = o.id and t.owner = 'joiner'),
         (select count(t.done_at)::int from onboarding_tasks t
          where t.onboarding_id = o.id and t.owner = 'joiner')
  from onboardings o
  join employees e on e.id = o.employee_id
  join departments d on d.id = e.department_id
  join locations l on l.id = e.location_id
  left join teams tm on tm.id = e.team_id
  left join employees h on h.id = o.hr_id
  left join users hu on hu.id = h.user_id
  where o.employee_id = v_me and o.start_date + 30 >= p_today;
end;
$$;

-- The tasks the joiner sees on their checklist, in due order. mine: their own to-dos.
create or replace function onboarding_welcome_tasks(p_actor_id uuid, p_onboarding_id uuid)
returns table (
  id       uuid,
  title    text,
  hint     text,
  owner    onboarding_owner,
  due_date date,
  due_days integer,
  link     onboarding_link,
  done_at  timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not onboarding_can_see_joiner(p_actor_id, p_onboarding_id) then
    raise exception 'Not allowed: onboarding joiner' using errcode = 'AT403';
  end if;
  return query
  select t.id, t.title, t.hint, t.owner, t.due_date, t.due_date - o.start_date, t.link, t.done_at
  from onboarding_tasks t
  join onboardings o on o.id = t.onboarding_id
  where t.onboarding_id = p_onboarding_id and (t.joiner_sees or t.owner = 'joiner')
  order by t.due_date, t.created_at, t.title;
end;
$$;

-- What the joiner has sent: personal details and their bank account, as much of it as anyone
-- reads here (the last four digits).
create or replace function onboarding_details(p_actor_id uuid, p_onboarding_id uuid)
returns table (
  address            text,
  birth_date         date,
  phone              text,
  emergency_name     text,
  emergency_relation text,
  emergency_phone    text,
  personal_saved_at  timestamptz,
  bank_holder        text,
  bank_last4         text,
  bank_ifsc          text,
  bank_name          text,
  bank_saved_at      timestamptz,
  can_reveal_bank    boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not onboarding_can_see_joiner(p_actor_id, p_onboarding_id) then
    raise exception 'Not allowed: onboarding joiner' using errcode = 'AT403';
  end if;
  return query
  select pe.address, e.birth_date, pr.phone, pe.emergency_name, pe.emergency_relation,
         pe.emergency_phone, pe.updated_at, b.holder_name, b.account_last4, b.ifsc, b.bank_name,
         b.updated_at,
         b.employee_id is not null
           and app_permission_scope(p_actor_id, 'bank_details.read') is not distinct from 'all'
  from onboardings o
  join employees e on e.id = o.employee_id
  left join employee_personal pe on pe.employee_id = e.id
  left join employee_profiles pr on pr.employee_id = e.id
  left join employee_bank_accounts b on b.employee_id = e.id
  where o.id = p_onboarding_id;
end;
$$;

-- The encrypted account number, for the app to decrypt for HR or Finance. Every read is in the
-- audit log.
create or replace function onboarding_bank_cipher(p_actor_id uuid, p_onboarding_id uuid)
returns table (account_cipher text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
declare
  v_emp    uuid;
  v_cipher text;
begin
  perform app_require_scope_all(p_actor_id, 'bank_details.read');
  select o.employee_id, b.account_cipher into v_emp, v_cipher
  from onboardings o
  join employee_bank_accounts b on b.employee_id = o.employee_id
  where o.id = p_onboarding_id;
  if v_cipher is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'bank_details.revealed', 'employee', v_emp, '{}'::jsonb);
  return query select v_cipher;
end;
$$;

-- The joiner's address, birth date, phone and emergency contact. Ticks "personal details".
create or replace function onboarding_save_personal(
  p_actor_id           uuid,
  p_onboarding_id      uuid,
  p_address            text,
  p_birth_date         date,
  p_phone              text,
  p_emergency_name     text,
  p_emergency_relation text,
  p_emergency_phone    text,
  p_today              date
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_o        onboardings := onboarding_lock_joiner(p_actor_id, p_onboarding_id);
  v_address  text := btrim(coalesce(p_address, ''));
  v_name     text := btrim(coalesce(p_emergency_name, ''));
  v_relation text := btrim(coalesce(p_emergency_relation, ''));
  v_phone    text := btrim(coalesce(p_phone, ''));
  v_ephone   text := btrim(coalesce(p_emergency_phone, ''));
  v_pattern  text := '^\+?[0-9 ()-]{7,20}$';
begin
  if char_length(v_address) not between 1 and 300 then
    raise exception 'address_invalid' using errcode = 'AT422';
  end if;
  if p_birth_date is null or p_birth_date > p_today - interval '16 years'
     or p_birth_date < p_today - interval '100 years' then
    raise exception 'birth_date_invalid' using errcode = 'AT422';
  end if;
  if v_phone !~ v_pattern then
    raise exception 'phone_invalid' using errcode = 'AT422';
  end if;
  if char_length(v_name) not between 1 and 80 then
    raise exception 'emergency_name_invalid' using errcode = 'AT422';
  end if;
  if char_length(v_relation) not between 1 and 40 then
    raise exception 'emergency_relation_invalid' using errcode = 'AT422';
  end if;
  if v_ephone !~ v_pattern then
    raise exception 'emergency_phone_invalid' using errcode = 'AT422';
  end if;

  insert into employee_personal (employee_id, address, emergency_name, emergency_relation,
                                 emergency_phone)
  values (v_o.employee_id, v_address, v_name, v_relation, v_ephone)
  on conflict (employee_id) do update
  set address = excluded.address, emergency_name = excluded.emergency_name,
      emergency_relation = excluded.emergency_relation,
      emergency_phone = excluded.emergency_phone;
  insert into employee_profiles (employee_id, phone) values (v_o.employee_id, v_phone)
  on conflict (employee_id) do update set phone = excluded.phone;
  update employees e set birth_date = p_birth_date where e.id = v_o.employee_id;

  perform onboarding_tick_link(v_o.id, 'personal', true, app_actor_employee(p_actor_id));
end;
$$;

-- The joiner's bank account. The app checks and encrypts the number; here only its shape and
-- the last four digits. Ticks "bank details".
create or replace function onboarding_save_bank(
  p_actor_id      uuid,
  p_onboarding_id uuid,
  p_holder_name   text,
  p_cipher        text,
  p_last4         text,
  p_ifsc          text,
  p_bank_name     text
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_o      onboardings := onboarding_lock_joiner(p_actor_id, p_onboarding_id);
  v_me     uuid := app_actor_employee(p_actor_id);
  v_holder text := btrim(coalesce(p_holder_name, ''));
  v_ifsc   text := upper(btrim(coalesce(p_ifsc, '')));
  v_bank   text := nullif(btrim(coalesce(p_bank_name, '')), '');
begin
  if char_length(v_holder) not between 1 and 80 then
    raise exception 'holder_invalid' using errcode = 'AT422';
  end if;
  if coalesce(p_cipher, '') !~ '^v1:[A-Za-z0-9+/=]+$' or coalesce(p_last4, '') !~ '^[0-9]{4}$' then
    raise exception 'account_invalid' using errcode = 'AT422';
  end if;
  if v_ifsc !~ '^[A-Z]{4}0[A-Z0-9]{6}$' then
    raise exception 'ifsc_invalid' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_bank, '')) > 80 then
    raise exception 'bank_name_too_long' using errcode = 'AT422';
  end if;

  insert into employee_bank_accounts (employee_id, holder_name, account_cipher, account_last4,
                                      ifsc, bank_name, updated_by)
  values (v_o.employee_id, v_holder, p_cipher, p_last4, v_ifsc, v_bank, v_me)
  on conflict (employee_id) do update
  set holder_name = excluded.holder_name, account_cipher = excluded.account_cipher,
      account_last4 = excluded.account_last4, ifsc = excluded.ifsc,
      bank_name = excluded.bank_name, updated_by = excluded.updated_by;
  insert into audit_log (actor_id, action, entity, entity_id, details)
  values (p_actor_id, 'bank_details.saved', 'employee', v_o.employee_id,
          jsonb_build_object('last4', p_last4));

  perform onboarding_tick_link(v_o.id, 'bank', true, v_me);
end;
$$;

-- "Documents" is done with at least one ID proof and the signed contract, sent from the
-- welcome page. They are the joiner's documents (employee_documents), marked by kind.
create or replace function onboarding_sync_documents(p_onboarding_id uuid, p_by uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform onboarding_tick_link(
    p_onboarding_id, 'documents',
    (select count(distinct d.onboarding_kind) = 2
     from employee_documents d
     join onboardings o on o.employee_id = d.employee_id
     where o.id = p_onboarding_id and d.onboarding_kind is not null),
    p_by);
end;
$$;
revoke execute on function onboarding_sync_documents(uuid, uuid) from public, app_exec;

-- Files the joiner sent from the welcome page, newest last.
create or replace function onboarding_document_list(p_actor_id uuid, p_onboarding_id uuid)
returns table (
  id         uuid,
  kind       onboarding_document_kind,
  file_name  text,
  size_bytes integer,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not onboarding_can_see_joiner(p_actor_id, p_onboarding_id) then
    raise exception 'Not allowed: onboarding joiner' using errcode = 'AT403';
  end if;
  return query
  select d.id, d.onboarding_kind, d.file_name, d.size_bytes, d.created_at
  from employee_documents d
  join onboardings o on o.employee_id = d.employee_id
  where o.id = p_onboarding_id and d.onboarding_kind is not null
  order by d.onboarding_kind, d.created_at;
end;
$$;

-- Files finished uploads as the joiner's documents of one kind: at most 5 of each kind. The
-- contract counts as the required "Signed contract"; an ID proof is named after its file.
create or replace function onboarding_add_documents(
  p_actor_id      uuid,
  p_onboarding_id uuid,
  p_kind          onboarding_document_kind,
  p_files         jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_o     onboardings := onboarding_lock_joiner(p_actor_id, p_onboarding_id);
  v_me    uuid := app_actor_employee(p_actor_id);
  v_count int := jsonb_array_length(coalesce(p_files, '[]'::jsonb));
  v_type  uuid;
  f       record;
begin
  if v_count = 0 or p_kind is null then
    raise exception 'invalid_upload' using errcode = 'AT422';
  end if;
  if v_count + (select count(*) from employee_documents d
                where d.employee_id = v_o.employee_id and d.onboarding_kind = p_kind) > 5 then
    raise exception 'too_many_files' using errcode = 'AT422';
  end if;
  if p_kind = 'contract' then
    select r.id into v_type from required_document_types r where r.title = 'Signed contract';
  end if;

  for f in select * from jsonb_to_recordset(p_files) as x(upload_id uuid, name text, size int) loop
    perform documents_attach(
      v_o.employee_id, v_me,
      case p_kind when 'contract' then 'contract' else 'id' end::document_category,
      case p_kind when 'contract' then 'Signed contract'
           else left(regexp_replace(documents_clean_name(f.name), '\.[A-Za-z0-9]+$', ''), 120) end,
      v_type, f.upload_id, f.name, f.size, 'welcome', p_kind);
  end loop;

  perform onboarding_sync_documents(v_o.id, v_me);
end;
$$;

-- Removes a document sent from the welcome page.
create or replace function onboarding_remove_document(p_actor_id uuid, p_document_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_doc employee_documents;
  v_o   onboardings;
begin
  perform app_require_actor(p_actor_id);
  select * into v_doc from employee_documents d
  where d.id = p_document_id and d.onboarding_kind is not null;
  if v_doc.id is null then
    raise exception 'not_found' using errcode = 'AT422';
  end if;
  select * into v_o from onboardings o where o.employee_id = v_doc.employee_id;
  v_o := onboarding_lock_joiner(p_actor_id, v_o.id);
  perform documents_detach(v_doc.id, app_actor_employee(p_actor_id));
  perform onboarding_sync_documents(v_o.id, app_actor_employee(p_actor_id));
end;
$$;

-- Where a welcome-page document's file is: the joiner and HR (zero rows otherwise).
create or replace function onboarding_document(p_actor_id uuid, p_document_id uuid)
returns table (storage_key text, file_name text, content_type text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query select * from documents_file(p_actor_id, p_document_id);
end;
$$;

-- The laptops a joiner can pick.
create or replace function onboarding_kit_laptops(p_actor_id uuid)
returns table (key text, name text, specs text)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  return query select k.key, k.name, k.specs from onboarding_kit_laptops k order by k.position, k.name;
end;
$$;

-- The kit the joiner picked (zero rows: not yet). locked: they've started, so it can't change.
create or replace function onboarding_kit(p_actor_id uuid, p_onboarding_id uuid, p_today date)
returns table (
  laptop      text,
  laptop_name text,
  tshirt      text,
  keyboard    text,
  extras      text[],
  note        text,
  updated_at  timestamptz,
  locked      boolean
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  perform app_require_actor(p_actor_id);
  if not onboarding_can_see_joiner(p_actor_id, p_onboarding_id) then
    raise exception 'Not allowed: onboarding joiner' using errcode = 'AT403';
  end if;
  return query
  select k.laptop, kl.name, k.tshirt, k.keyboard, k.extras, k.note, k.updated_at,
         o.start_date <= p_today
  from onboarding_kits k
  join onboardings o on o.id = k.onboarding_id
  join onboarding_kit_laptops kl on kl.key = k.laptop
  where k.onboarding_id = p_onboarding_id;
end;
$$;

-- Picks (or changes) the welcome kit, until the start date. Each desk extra becomes an IT task
-- due two days before day 1; extras taken out drop their task unless it's done. Ticks "kit".
create or replace function onboarding_save_kit(
  p_actor_id      uuid,
  p_onboarding_id uuid,
  p_laptop        text,
  p_tshirt        text,
  p_keyboard      text,
  p_extras        text[],
  p_note          text,
  p_today         date
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_o      onboardings := onboarding_lock_joiner(p_actor_id, p_onboarding_id);
  v_me     uuid := app_actor_employee(p_actor_id);
  v_extras text[] := array(select distinct x from unnest(coalesce(p_extras, '{}')) as x order by x);
  v_note   text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if v_o.start_date <= p_today then
    raise exception 'kit_locked' using errcode = 'AT422';
  end if;
  if not exists (select 1 from onboarding_kit_laptops k where k.key = p_laptop) then
    raise exception 'laptop_invalid' using errcode = 'AT422';
  end if;
  if coalesce(p_tshirt, '') not in ('xs', 's', 'm', 'l', 'xl', 'xxl') then
    raise exception 'tshirt_invalid' using errcode = 'AT422';
  end if;
  if coalesce(p_keyboard, '') not in ('us', 'uk', 'in') then
    raise exception 'keyboard_invalid' using errcode = 'AT422';
  end if;
  if not v_extras <@ array['monitor', 'headset', 'mouse'] then
    raise exception 'extras_invalid' using errcode = 'AT422';
  end if;
  if char_length(coalesce(v_note, '')) > 200 then
    raise exception 'note_too_long' using errcode = 'AT422';
  end if;

  insert into onboarding_kits (onboarding_id, laptop, tshirt, keyboard, extras, note)
  values (v_o.id, p_laptop, p_tshirt, p_keyboard, v_extras, v_note)
  on conflict (onboarding_id) do update
  set laptop = excluded.laptop, tshirt = excluded.tshirt, keyboard = excluded.keyboard,
      extras = excluded.extras, note = excluded.note;

  delete from onboarding_tasks t
  where t.onboarding_id = v_o.id and t.kit_item is not null and t.done_at is null
    and not t.kit_item = any(v_extras);
  insert into onboarding_tasks (onboarding_id, title, hint, owner, due_date, link, kit_item)
  select v_o.id,
         case x when 'monitor' then 'Monitor on their desk'
                when 'headset' then 'Headset' else 'Mouse' end,
         'Picked in their welcome kit', 'it', v_o.start_date - 2, 'accessory', x
  from unnest(v_extras) as x
  where not exists (select 1 from onboarding_tasks t
                    where t.onboarding_id = v_o.id and t.kit_item = x);

  perform onboarding_tick_link(v_o.id, 'kit', true, v_me);
end;
$$;

-- The only ways to book, change a booking, or create and publish a salon.
-- Each function checks who is calling, because it runs with full rights.

create function private.minutes(t time) returns integer
language sql immutable set search_path = '' as $$ select (extract(epoch from t) / 60)::integer $$;

create function private.now_local() returns timestamp
language sql stable set search_path = '' as $$ select now() at time zone 'Asia/Colombo' $$;

create function private.log(p_action text, p_subject uuid, p_name text, p_detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, actor_email, action, subject_id, subject_name, detail)
  values (auth.uid(), coalesce(auth.jwt() ->> 'email', ''), p_action, p_subject, p_name, p_detail);
$$;

create function private.require_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'Only administrators can do this.' using errcode = '42501';
  end if;
end $$;

/* ---------- Accounts ---------- */

-- Every login gets a profile. Bad optional details are dropped rather than blocking the sign-up.
create function private.on_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := coalesce(new.raw_user_meta_data ->> 'phone', '');
begin
  if regexp_replace(v_phone, '[\s-]', '', 'g') !~ '^(0|\+94)\d{9}$' then v_phone := ''; end if;
  insert into public.profiles (id, email, name, phone, city)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'name', ''), 100),
    v_phone,
    left(coalesce(new.raw_user_meta_data ->> 'city', ''), 60)
  );
  return new;
end $$;
create trigger on_user_created after insert on auth.users
  for each row execute function private.on_user_created();

create function private.on_user_email_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;
create trigger on_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function private.on_user_email_changed();

create function public.set_customer_status(p_customer uuid, p_status public.customer_status) returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  perform private.require_admin();
  update public.profiles set status = p_status where id = p_customer returning name into v_name;
  if not found then raise exception 'That customer no longer exists.'; end if;
  perform private.log('customer ' || p_status, p_customer, v_name);
end $$;

/* ---------- Salons ---------- */

-- Drafts can hold half-finished rows. Once a salon is out of draft, its menu must stay valid.
create function private.check_service() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select status from public.salons where id = new.salon_id) <> 'draft'
    and (char_length(trim(new.name)) < 2 or new.price < 100 or new.duration < 10) then
    raise exception 'A service needs a name, a price of LKR 100 or more and at least 10 minutes.';
  end if;
  return new;
end $$;
create trigger check_service before insert or update on public.services
  for each row execute function private.check_service();

create function private.assert_publishable(p_salon uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  s public.salons;
  p public.salon_private;
  v_name text;
begin
  select * into s from public.salons where id = p_salon;
  select * into p from public.salon_private where salon_id = p_salon;
  if p.salon_id is null or not (p.registration_checked and p.owner_checked and p.premises_checked) then
    raise exception 'All three verification checks must be done first.';
  end if;
  if char_length(trim(p.registration_no)) < 3 then raise exception 'Enter the business registration number.'; end if;
  if char_length(trim(p.owner_name)) < 2 then raise exception 'Enter the owner''s name.'; end if;
  if p.owner_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then raise exception 'Enter the owner''s email.'; end if;
  if char_length(trim(s.tagline)) < 5 then raise exception 'Add a short tagline.'; end if;

  select o.name into v_name from public.salons o
    where o.id <> p_salon
      and regexp_replace(regexp_replace(o.phone, '\D', '', 'g'), '^94', '0')
        = regexp_replace(regexp_replace(s.phone, '\D', '', 'g'), '^94', '0')
    limit 1;
  if found then raise exception 'That phone number is already used by %.', v_name; end if;

  if (select count(*) from public.salon_hours where salon_id = p_salon) <> 7
    or not exists (select 1 from public.salon_hours where salon_id = p_salon and not closed) then
    raise exception 'Set opening hours for the week.';
  end if;
  if not exists (select 1 from public.services where salon_id = p_salon) then
    raise exception 'Add at least one service.';
  end if;
  if not exists (select 1 from public.staff where salon_id = p_salon) then
    raise exception 'Add at least one staff member.';
  end if;
  if exists (
    select 1 from public.services
    where salon_id = p_salon and (char_length(trim(name)) < 2 or price < 100 or duration < 10)
  ) then
    raise exception 'A service needs a name, a price of LKR 100 or more and at least 10 minutes.';
  end if;
  select x.name into v_name from public.services x
    where x.salon_id = p_salon
      and not exists (select 1 from public.staff_services l where l.service_id = x.id)
    limit 1;
  if found then raise exception 'Nobody is assigned to %.', v_name; end if;
end $$;

-- Saves everything the website builder collects, all or nothing. The web address is set once.
create function public.save_salon(p_salon jsonb, p_enquiry uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := nullif(p_salon ->> 'id', '')::uuid;
  v_new boolean := v_id is null;
  v_status public.salon_status;
  v_constraint text;
begin
  perform private.require_admin();

  if v_new then
    insert into public.salons (slug, name) values (p_salon ->> 'slug', trim(p_salon ->> 'name')) returning id into v_id;
  end if;

  update public.salons set
    name = trim(p_salon ->> 'name'),
    tagline = coalesce(p_salon ->> 'tagline', ''),
    description = coalesce(p_salon ->> 'description', ''),
    city = coalesce(p_salon ->> 'city', ''),
    area = coalesce(p_salon ->> 'area', ''),
    address = coalesce(p_salon ->> 'address', ''),
    phone = coalesce(p_salon ->> 'phone', ''),
    email = coalesce(p_salon ->> 'email', ''),
    cover = coalesce(p_salon ->> 'cover', ''),
    gallery = array(select jsonb_array_elements_text(coalesce(p_salon -> 'gallery', '[]'))),
    booking_mode = (p_salon ->> 'bookingMode')::public.booking_mode,
    theme = (p_salon ->> 'theme')::public.salon_theme
  where id = v_id returning status into v_status;
  if not found then raise exception 'That salon no longer exists.'; end if;

  insert into public.salon_private as t
    (salon_id, owner_name, owner_email, registration_no, registration_checked, owner_checked, premises_checked)
  values (
    v_id,
    trim(coalesce(p_salon ->> 'ownerName', '')),
    lower(trim(coalesce(p_salon ->> 'ownerEmail', ''))),
    trim(coalesce(p_salon ->> 'registrationNo', '')),
    coalesce((p_salon -> 'checks' ->> 'registration')::boolean, false),
    coalesce((p_salon -> 'checks' ->> 'owner')::boolean, false),
    coalesce((p_salon -> 'checks' ->> 'premises')::boolean, false)
  )
  on conflict (salon_id) do update set
    owner_name = excluded.owner_name,
    owner_email = excluded.owner_email,
    registration_no = excluded.registration_no,
    registration_checked = excluded.registration_checked,
    owner_checked = excluded.owner_checked,
    premises_checked = excluded.premises_checked;

  insert into public.salon_hours (salon_id, weekday, opens, closes, closed)
  select v_id, n - 1, (h ->> 'open')::time, (h ->> 'close')::time, (h ->> 'closed')::boolean
  from jsonb_array_elements(p_salon -> 'hours') with ordinality as x (h, n)
  on conflict (salon_id, weekday) do update set
    opens = excluded.opens, closes = excluded.closes, closed = excluded.closed;

  -- Kept rows keep their id, so existing bookings stay linked. The salon check stops a borrowed id.
  delete from public.services where salon_id = v_id
    and id not in (select (x ->> 'id')::uuid from jsonb_array_elements(p_salon -> 'services') x);
  insert into public.services as t (id, salon_id, name, description, category, price, duration, position)
  select (x ->> 'id')::uuid, v_id, trim(x ->> 'name'), coalesce(x ->> 'description', ''),
    (x ->> 'category')::public.category, (x ->> 'price')::integer, (x ->> 'duration')::integer, n
  from jsonb_array_elements(p_salon -> 'services') with ordinality as r (x, n)
  on conflict (id) do update set
    name = excluded.name, description = excluded.description, category = excluded.category,
    price = excluded.price, duration = excluded.duration, position = excluded.position
  where t.salon_id = v_id;

  delete from public.staff where salon_id = v_id
    and id not in (select (x ->> 'id')::uuid from jsonb_array_elements(p_salon -> 'staff') x);
  insert into public.staff as t (id, salon_id, name, title, days, starts, ends, position)
  select (x ->> 'id')::uuid, v_id, trim(x ->> 'name'), trim(coalesce(x ->> 'title', '')),
    array(select d::smallint from jsonb_array_elements_text(x -> 'days') d),
    (x ->> 'start')::time, (x ->> 'end')::time, n
  from jsonb_array_elements(p_salon -> 'staff') with ordinality as r (x, n)
  on conflict (id) do update set
    name = excluded.name, title = excluded.title, days = excluded.days,
    starts = excluded.starts, ends = excluded.ends, position = excluded.position
  where t.salon_id = v_id;

  delete from public.staff_services where salon_id = v_id;
  insert into public.staff_services (salon_id, staff_id, service_id)
  select v_id, (x ->> 'id')::uuid, s::uuid
  from jsonb_array_elements(p_salon -> 'staff') x, jsonb_array_elements_text(x -> 'serviceIds') s;

  if v_status <> 'draft' then perform private.assert_publishable(v_id); end if;
  if p_enquiry is not null then update public.enquiries set status = 'accepted' where id = p_enquiry; end if;
  perform private.log(
    case when v_new then 'salon created' else 'salon edited' end,
    v_id, p_salon ->> 'name', jsonb_build_object('checks', p_salon -> 'checks')
  );
  return v_id;
exception when unique_violation then
  get stacked diagnostics v_constraint = constraint_name;
  raise exception '%', case v_constraint
    when 'salons_slug_key' then 'That web address is already in use.'
    when 'salon_private_registration_no_key' then 'That registration number is already used by another salon.'
    else 'Part of this salon clashes with an existing one.' end;
end $$;

create function public.set_salon_status(p_salon uuid, p_status public.salon_status) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.salons;
begin
  perform private.require_admin();
  select * into s from public.salons where id = p_salon for update;
  if not found then raise exception 'That salon no longer exists.'; end if;
  if not (
    (s.status in ('draft', 'suspended') and p_status = 'approved')
    or (s.status = 'approved' and p_status = 'suspended')
  ) then
    raise exception 'A % salon can''t be changed to %.', s.status, p_status;
  end if;
  if p_status = 'approved' then perform private.assert_publishable(p_salon); end if;
  update public.salons set status = p_status, published_at = coalesce(published_at, now()) where id = p_salon;
  perform private.log(
    case when p_status = 'suspended' then 'salon suspended' when s.status = 'draft' then 'salon published'
      else 'salon reinstated' end,
    p_salon, s.name
  );
end $$;

/* ---------- Bookings ---------- */

-- Salon open, staff on shift, on the half hour, in the future and within 60 days.
create function private.slot_ok(p_staff uuid, p_duration integer, p_date date, p_time time) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.staff m
    join public.salon_hours h on h.salon_id = m.salon_id and h.weekday = extract(dow from p_date)
    where m.id = p_staff
      and p_date + p_time > private.now_local()
      and p_date <= private.now_local()::date + 60
      and not h.closed
      and extract(dow from p_date)::smallint = any (m.days)
      and extract(second from p_time) = 0
      and (private.minutes(p_time) - private.minutes(h.opens)) % 30 = 0
      and private.minutes(p_time) >= greatest(private.minutes(h.opens), private.minutes(m.starts))
      and private.minutes(p_time) + p_duration <= least(private.minutes(h.closes), private.minutes(m.ends))
  );
$$;

-- What the calendar needs to show free times: when each person is busy, never with whom.
create function public.busy_times(p_salon uuid, p_from date, p_to date)
returns table (staff_id uuid, date date, start_time time, duration integer)
language sql stable security definer set search_path = '' as $$
  select b.staff_id, b.date, b.start_time, b.duration
  from public.bookings b
  join public.salons s on s.id = b.salon_id and s.status = 'approved'
  where b.salon_id = p_salon
    and b.staff_id is not null
    and b.status in ('pending', 'confirmed', 'completed')
    and b.date between greatest(p_from, private.now_local()::date) and least(p_to, private.now_local()::date + 60);
$$;

-- p_staff null means any available stylist. The caller never supplies a price, fee or status.
create function public.book_appointment(
  p_service uuid, p_staff uuid, p_date date, p_time time, p_type public.booking_type
) returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.profiles;
  v_salon public.salons;
  v_service public.services;
  v_staff public.staff;
  v_booking public.bookings;
  v_instant boolean;
begin
  select * into v_customer from public.profiles where id = auth.uid();
  if not found then raise exception 'Please log in to book.' using errcode = '42501'; end if;
  if v_customer.status = 'suspended' then
    raise exception 'This account has been suspended. Please contact support.' using errcode = '42501';
  end if;
  select * into v_service from public.services where id = p_service;
  select * into v_salon from public.salons where id = v_service.salon_id and status = 'approved';
  if not found then raise exception 'This service is no longer available. Please choose another.'; end if;
  v_instant := p_type = 'instant' and v_salon.booking_mode = 'auto';

  for v_staff in
    select m.* from public.staff m
    join public.staff_services l on l.staff_id = m.id and l.service_id = p_service
    where (p_staff is null or m.id = p_staff) and private.slot_ok(m.id, v_service.duration, p_date, p_time)
    order by m.position, m.id
  loop
    begin
      insert into public.bookings (
        salon_id, customer_id, service_id, staff_id, salon_name, customer_name, service_name, staff_name,
        duration, price, fee, date, start_time, status, type
      ) values (
        v_salon.id, v_customer.id, v_service.id, v_staff.id, v_salon.name, v_customer.name, v_service.name, v_staff.name,
        v_service.duration, v_service.price, 50, p_date, p_time,
        case when v_instant then 'confirmed' else 'pending' end::public.booking_status,
        case when v_instant then 'instant' else 'request' end::public.booking_type
      ) returning * into v_booking;
      return v_booking;
    exception when exclusion_violation then
      null; -- this person is taken, try the next
    end;
  end loop;
  raise exception 'That time has just been taken. Please pick another slot.';
end $$;

create function public.set_booking_status(p_booking uuid, p_status public.booking_status) returns void
language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings;
  v_ok boolean := false;
  v_upcoming boolean;
begin
  select * into b from public.bookings
    where id = p_booking and (customer_id = auth.uid() or salon_id in (select private.my_salons()))
    for update;
  if not found then raise exception 'This booking can no longer be changed.' using errcode = '42501'; end if;
  v_upcoming := lower(b.during) > private.now_local();

  if b.customer_id = auth.uid() then
    v_ok := p_status = 'cancelled' and b.status in ('pending', 'confirmed') and v_upcoming;
  end if;
  if not v_ok and b.salon_id in (select private.my_salons()) then
    v_ok := case b.status
      when 'pending' then p_status = 'rejected' or (p_status = 'confirmed' and v_upcoming)
      when 'confirmed' then p_status = 'cancelled' or (p_status = 'completed' and not v_upcoming)
      else false end;
  end if;
  if not v_ok then raise exception 'A % booking can''t be changed to % now.', b.status, p_status; end if;
  update public.bookings set status = p_status where id = p_booking;
end $$;

-- Moving a visit needs fresh approval at salons that approve manually.
create function public.reschedule_booking(p_booking uuid, p_date date, p_time time) returns public.booking_status
language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings;
  v_salon public.salons;
  v_status public.booking_status;
begin
  select * into b from public.bookings where id = p_booking and customer_id = auth.uid() for update;
  if not found then raise exception 'This booking can no longer be changed.' using errcode = '42501'; end if;
  select * into v_salon from public.salons where id = b.salon_id and status = 'approved';
  if not found or b.status not in ('pending', 'confirmed') or lower(b.during) <= private.now_local() then
    raise exception 'This booking can no longer be changed.';
  end if;
  if b.staff_id is null then
    raise exception 'This stylist has left the salon. Please cancel and book again.';
  end if;
  if not private.slot_ok(b.staff_id, b.duration, p_date, p_time) then
    raise exception 'That time isn''t available. Please pick another slot.';
  end if;
  v_status := case when v_salon.booking_mode = 'manual' then 'pending' else b.status end;
  update public.bookings set date = p_date, start_time = p_time, status = v_status where id = p_booking;
  return v_status;
exception when exclusion_violation then
  raise exception 'That time has just been taken. Please pick another slot.';
end $$;

/* ---------- Who can call what ---------- */

revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.my_salons() to anon, authenticated;
grant execute on function public.busy_times(uuid, date, date) to anon, authenticated;
grant execute on function
  public.book_appointment(uuid, uuid, date, time, public.booking_type),
  public.set_booking_status(uuid, public.booking_status),
  public.reschedule_booking(uuid, date, time),
  public.save_salon(jsonb, uuid),
  public.set_salon_status(uuid, public.salon_status),
  public.set_customer_status(uuid, public.customer_status)
to authenticated;

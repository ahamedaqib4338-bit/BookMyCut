-- Appointments and the salon's own calendar, shared by every device.
-- Everything that takes someone's time locks the salon first, so two people can't take the same time at once.

/* ---------- Time the salon fills itself ---------- */

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  staff_id uuid not null,
  date date not null,
  start_time time not null,
  duration integer not null check (duration between 1 and 1440),
  during tsrange not null generated always as (
    tsrange(date + start_time, date + start_time + duration * interval '1 minute')
  ) stored,
  kind text not null check (kind in ('phone', 'walkin', 'closed')),
  name text not null default '' check (char_length(name) <= 60),
  -- Shared when the whole shop closes, so it reopens together.
  group_id uuid,
  created_at timestamptz not null default now(),
  foreign key (staff_id, salon_id) references public.staff (id, salon_id) on delete cascade
);
create index on public.blocks (salon_id, date);
create index on public.blocks (staff_id, date);

alter table public.blocks enable row level security;
revoke all on public.blocks from anon, authenticated;
-- Adding or lengthening goes through the functions below. Naming and removing can't clash with anything.
grant select, delete on public.blocks to authenticated;
grant update (name) on public.blocks to authenticated;
create policy "The salon reads its calendar" on public.blocks for select to authenticated
  using (salon_id in (select private.my_salons()));
create policy "The salon names its entries" on public.blocks for update to authenticated
  using (salon_id in (select private.my_salons())) with check (salon_id in (select private.my_salons()));
create policy "The salon frees time" on public.blocks for delete to authenticated
  using (salon_id in (select private.my_salons()));

-- So the salon can call someone about their visit. Copied, as the profile itself stays private.
alter table public.bookings add column customer_phone text not null default '';

/* ---------- Shared checks ---------- */

create function private.lock_calendar(p_salon uuid) returns void
language sql volatile set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended(p_salon::text, 0));
$$;

-- What is in one person's calendar that day, in minutes from midnight.
create function private.calendar(p_staff uuid, p_date date)
returns table (id uuid, kind text, label text, starts integer, ends integer, done boolean)
language sql stable security definer set search_path = '' as $$
  select b.id, 'booking', b.customer_name, private.minutes(b.start_time), private.minutes(b.start_time) + b.duration,
    b.status = 'completed'
  from public.bookings b
  where b.staff_id = p_staff and b.date = p_date and b.status in ('pending', 'confirmed', 'completed')
  union all
  select k.id, k.kind, case when k.kind = 'closed' then 'Closed time' else coalesce(nullif(k.name, ''), 'A booking') end,
    private.minutes(k.start_time), private.minutes(k.start_time) + k.duration, false
  from public.blocks k
  where k.staff_id = p_staff and k.date = p_date;
$$;

create function private.is_free(p_staff uuid, p_date date, p_from integer, p_to integer, p_ignore uuid default null)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from private.calendar(p_staff, p_date) c
    where c.starts < p_to and c.ends > p_from and c.id is distinct from p_ignore
  );
$$;

create function private.clock(p_minutes integer) returns text
language sql immutable set search_path = '' as $$
  select to_char(time '00:00' + p_minutes * interval '1 minute', 'FMHH12:MI AM');
$$;

-- The caller's own salon for this person, with its calendar locked.
create function private.my_calendar(p_staff uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_salon uuid;
begin
  select salon_id into v_salon from public.staff
    where id = p_staff and salon_id in (select private.my_salons());
  if not found then raise exception 'You can''t change this calendar.' using errcode = '42501'; end if;
  perform private.lock_calendar(v_salon);
  return v_salon;
end $$;

-- As before, and today keeps the next few half hours for people who walk in.
create or replace function private.slot_ok(p_staff uuid, p_duration integer, p_date date, p_time time) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.staff m
    join public.salons s on s.id = m.salon_id
    join public.salon_hours h on h.salon_id = m.salon_id and h.weekday = extract(dow from p_date)
    where m.id = p_staff
      and p_date + p_time > private.now_local()
      and p_date <= private.now_local()::date + 60
      and (
        p_date > private.now_local()::date
        or private.minutes(p_time) >= private.minutes(h.opens)
          + floor((private.minutes(date_trunc('minute', private.now_local())::time) - private.minutes(h.opens)) / 30.0) * 30
          + s.lead_slots * 30
      )
      and not h.closed
      and extract(dow from p_date)::smallint = any (m.days)
      and extract(second from p_time) = 0
      and (private.minutes(p_time) - private.minutes(h.opens)) % 30 = 0
      and private.minutes(p_time) >= greatest(private.minutes(h.opens), private.minutes(m.starts))
      and private.minutes(p_time) + p_duration <= least(private.minutes(h.closes), private.minutes(m.ends))
  );
$$;

-- Haircuts are booked at once unless the salon says otherwise. The same rule is in src/lib/availability.ts.
create function private.is_instant(s public.services) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(s.instant, s.category in ('hair', 'mens') and s.name ~* '\m(hair)?cuts?\M|\mfade|\mfringe');
$$;

/* ---------- Customers ---------- */

drop function public.busy_times(uuid, date, date);
drop function public.book_appointment(uuid, uuid, date, time, public.booking_type);

-- When each person is busy from today on. Never with whom or why. One value, so no row limit can cut it short.
create function public.busy_times(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with salon as (select id from public.salons where slug = p_slug and status = 'approved'),
  taken as (
    select b.staff_id, b.date, b.start_time, b.duration from public.bookings b
    where b.salon_id = (select id from salon) and b.staff_id is not null
      and b.status in ('pending', 'confirmed', 'completed')
    union all
    select k.staff_id, k.date, k.start_time, k.duration from public.blocks k
    where k.salon_id = (select id from salon)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'staff', staff_id, 'date', date, 'time', to_char(start_time, 'HH24:MI'), 'duration', duration
  )), '[]')
  from taken
  where date between private.now_local()::date and private.now_local()::date + 60;
$$;

-- p_staff null means any available stylist. The caller never supplies a price, fee or status.
create function public.book_appointment(p_service uuid, p_staff uuid, p_date date, p_time time)
returns public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.profiles;
  v_salon public.salons;
  v_service public.services;
  v_staff public.staff;
  v_booking public.bookings;
begin
  select * into v_customer from public.profiles where id = auth.uid() for share;
  if not found then raise exception 'Please log in to book.' using errcode = '42501'; end if;
  if v_customer.status = 'suspended' then
    raise exception 'This account has been suspended. Please contact support.' using errcode = '42501';
  end if;
  select * into v_service from public.services where id = p_service;
  select * into v_salon from public.salons where id = v_service.salon_id and status = 'approved';
  if not found or not private.is_instant(v_service) then
    raise exception 'This service is no longer available. Please choose another.';
  end if;
  perform private.lock_calendar(v_salon.id);

  select m.* into v_staff from public.staff m
    join public.staff_services l on l.staff_id = m.id and l.service_id = p_service
    where (p_staff is null or m.id = p_staff)
      and private.slot_ok(m.id, v_service.duration, p_date, p_time)
      and private.is_free(m.id, p_date, private.minutes(p_time), private.minutes(p_time) + v_service.duration)
    order by m.position, m.id
    limit 1;
  if not found then raise exception 'That time has just been taken. Please pick another slot.'; end if;

  insert into public.bookings (
    salon_id, customer_id, service_id, staff_id, salon_name, customer_name, customer_phone, service_name, staff_name,
    duration, price, fee, date, start_time, status, type
  ) values (
    v_salon.id, v_customer.id, v_service.id, v_staff.id, v_salon.name, v_customer.name, v_customer.phone,
    v_service.name, v_staff.name, v_service.duration, v_service.price, 50, p_date, p_time, 'confirmed', 'instant'
  ) returning * into v_booking;
  return v_booking;
end $$;

-- For visits booked at once. One agreed by inquiry is changed by asking the salon.
create or replace function public.reschedule_booking(p_booking uuid, p_date date, p_time time)
returns public.booking_status
language plpgsql security definer set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking and customer_id = auth.uid();
  if not found then raise exception 'This booking can no longer be changed.' using errcode = '42501'; end if;
  perform private.lock_calendar(b.salon_id);
  select * into b from public.bookings where id = p_booking for update;
  if b.type <> 'instant' or b.status <> 'confirmed' or lower(b.during) <= private.now_local()
    or not exists (select 1 from public.salons where id = b.salon_id and status = 'approved') then
    raise exception 'This booking can no longer be changed.';
  end if;
  if b.staff_id is null then
    raise exception 'This stylist has left the salon. Please cancel and book again.';
  end if;
  if not private.slot_ok(b.staff_id, b.duration, p_date, p_time)
    or not private.is_free(b.staff_id, p_date, private.minutes(p_time), private.minutes(p_time) + b.duration, b.id) then
    raise exception 'That time has just been taken. Please pick another slot.';
  end if;
  update public.bookings set date = p_date, start_time = p_time where id = p_booking;
  return b.status;
end $$;

/* ---------- The salon's calendar ---------- */

-- One tap on an empty time: half an hour for a phone booking.
create function public.fill_time(p_staff uuid, p_date date, p_time time) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_salon uuid := private.my_calendar(p_staff);
  v_from integer := private.minutes(p_time);
  v_id uuid;
begin
  if p_date + p_time + interval '30 minutes' <= private.now_local()
    or p_date > private.now_local()::date + 60 or v_from + 30 > 1440 or extract(second from p_time) <> 0 then
    raise exception 'This time can''t be filled.';
  end if;
  if not private.is_free(p_staff, p_date, v_from, v_from + 30) then
    raise exception 'This time was just taken.';
  end if;
  insert into public.blocks (salon_id, staff_id, date, start_time, duration, kind)
    values (v_salon, p_staff, p_date, p_time, 30, 'phone') returning id into v_id;
  return v_id;
end $$;

-- Someone sat down just now. Shortened if the next customer comes sooner than half an hour.
create function public.walk_in(p_staff uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_salon uuid := private.my_calendar(p_staff);
  v_today date := private.now_local()::date;
  v_now integer := private.minutes(date_trunc('minute', private.now_local())::time);
  v_current record;
  v_next record;
  v_end integer;
  v_id uuid;
begin
  -- Finished early means the chair is free again.
  select * into v_current from private.calendar(p_staff, v_today) c
    where not c.done and c.starts <= v_now and c.ends > v_now order by c.kind = 'closed' desc limit 1;
  if found then
    if v_current.kind = 'closed' then raise exception 'You are closed now. Tap "I''m back" first.'; end if;
    raise exception '% is in the chair now.', v_current.label;
  end if;
  select * into v_next from private.calendar(p_staff, v_today) c
    where not c.done and c.starts > v_now order by c.starts limit 1;
  v_end := least(v_now + 30, v_next.starts, 1439);
  if v_end - v_now < 10 then
    if v_next.starts is null then raise exception 'The day is over.'; end if;
    raise exception '% comes at %.', v_next.label, private.clock(v_next.starts);
  end if;
  insert into public.blocks (salon_id, staff_id, date, start_time, duration, kind)
    values (v_salon, p_staff, v_today, time '00:00' + v_now * interval '1 minute', v_end - v_now, 'walkin')
    returning id into v_id;
  return v_id;
end $$;

-- The cut is taking longer. Takes a booking or an entry the salon made.
create function public.add_half_hour(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_staff uuid;
  v_date date;
  v_end integer;
  v_next record;
begin
  select staff_id into v_staff from (
    select staff_id from public.bookings where id = p_id and salon_id in (select private.my_salons())
    union all
    select staff_id from public.blocks where id = p_id and salon_id in (select private.my_salons())
  ) x;
  if v_staff is null then raise exception 'This is no longer in your calendar.' using errcode = '42501'; end if;
  perform private.my_calendar(v_staff);
  -- Read again now that nothing else can change it.
  select x.date, private.minutes(x.start_time) + x.duration into v_date, v_end from (
    select b.date, b.start_time, b.duration from public.bookings b where b.id = p_id and b.status = 'confirmed'
    union all
    select k.date, k.start_time, k.duration from public.blocks k where k.id = p_id and k.kind <> 'closed'
  ) x;
  if not found or v_date < private.now_local()::date then raise exception 'This can no longer be changed.'; end if;
  if v_end + 30 >= 1440 then raise exception 'The day is over.'; end if;
  select * into v_next from private.calendar(v_staff, v_date) c
    where c.id <> p_id and c.starts < v_end + 30 and c.ends > v_end order by c.starts limit 1;
  if found then raise exception '% is at %.', v_next.label, private.clock(v_next.starts); end if;
  update public.bookings set duration = duration + 30 where id = p_id;
  update public.blocks set duration = duration + 30 where id = p_id;
end $$;

-- Closes from now for some minutes, or for the rest of the day with null. A later day closes whole.
-- Returns the bookings inside that time. They stay booked, so the salon can call those customers.
create function public.close_time(p_staff uuid[], p_date date, p_minutes integer) returns setof public.bookings
language plpgsql security definer set search_path = '' as $$
declare
  v_salon uuid;
  v_today date := private.now_local()::date;
  v_from integer := 0;
  v_length integer;
  v_group uuid := gen_random_uuid();
begin
  if coalesce(cardinality(p_staff), 0) = 0 or p_date is null or p_date < v_today or p_date > v_today + 60
    or p_minutes < 1 then
    raise exception 'Choose who is closed, and a day from today on.';
  end if;
  v_salon := private.my_calendar(p_staff[1]);
  if exists (
    select 1 from unnest(p_staff) x where not exists (select 1 from public.staff where id = x and salon_id = v_salon)
  ) then
    raise exception 'You can''t change this calendar.' using errcode = '42501';
  end if;
  if p_date = v_today then v_from := private.minutes(date_trunc('minute', private.now_local())::time); end if;
  v_length := least(coalesce(p_minutes, 1440), 1440 - v_from);
  insert into public.blocks (salon_id, staff_id, date, start_time, duration, kind, group_id)
    select distinct v_salon, x, p_date, time '00:00' + v_from * interval '1 minute', v_length, 'closed', v_group
    from unnest(p_staff) x;
  return query select b.* from public.bookings b
    where b.staff_id = any (p_staff) and b.date = p_date and b.status in ('pending', 'confirmed')
      and private.minutes(b.start_time) >= v_from and private.minutes(b.start_time) < v_from + v_length
    order by b.start_time;
end $$;

/* ---------- Deleting an account also removes the copied phone number ---------- */

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := auth.uid();
  v_status public.customer_status;
begin
  -- Locked, so a booking made at the same moment can't slip through.
  select status into v_status from public.profiles where id = v_id for update;
  if not found then raise exception 'Please log in first.' using errcode = '42501'; end if;
  if exists (select 1 from public.admins where user_id = v_id)
    or exists (select 1 from public.salon_members where user_id = v_id) then
    raise exception 'Only customer accounts can be deleted here. Please contact the SalonConnect team.';
  end if;
  -- Otherwise a suspended customer could delete the account and sign up again.
  if v_status = 'suspended' then
    raise exception 'This account has been suspended. Please contact support.';
  end if;
  -- A login left open on a shared computer isn't enough. The password must have been given just now.
  if not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) a
    where a ->> 'method' = 'password'
      and (a ->> 'timestamp')::bigint > extract(epoch from now()) - 600
  ) then
    raise exception 'Enter your password again to delete your account.';
  end if;

  update public.bookings set status = 'cancelled'
    where customer_id = v_id and status in ('pending', 'confirmed') and lower(during) > private.now_local();
  update public.reviews set author = 'Former customer'
    where booking_id in (select id from public.bookings where customer_id = v_id);
  update public.bookings set customer_name = 'Deleted customer', customer_phone = '' where customer_id = v_id;
  -- Also removes the profile and every open session.
  delete from auth.users where id = v_id;
end $$;

/* ---------- Who can call what ---------- */

revoke execute on function
  private.lock_calendar(uuid), private.calendar(uuid, date), private.is_free(uuid, date, integer, integer, uuid),
  private.clock(integer), private.my_calendar(uuid), private.is_instant(public.services),
  public.busy_times(text), public.book_appointment(uuid, uuid, date, time), public.fill_time(uuid, date, time),
  public.walk_in(uuid), public.add_half_hour(uuid), public.close_time(uuid[], date, integer)
from public, anon, authenticated;
grant execute on function public.busy_times(text) to anon, authenticated;
grant execute on function
  public.book_appointment(uuid, uuid, date, time), public.fill_time(uuid, date, time), public.walk_in(uuid),
  public.add_half_hour(uuid), public.close_time(uuid[], date, integer)
to authenticated;

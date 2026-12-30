-- Inquiries, their chat, and offers that hold a time for 24 hours.
-- Accepting an inquiry makes a pending booking. It becomes confirmed when the customer pays.

/* ---------- Tables ---------- */

-- Asked with the first inquiry, then remembered.
alter table public.profiles add column gender text check (gender in ('female', 'male', 'private'));

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  -- The chat goes when the account is deleted. A paid visit stays in bookings.
  customer_id uuid not null references public.profiles on delete cascade,
  service_id uuid references public.services on delete set null,
  staff_id uuid references public.staff on delete set null,
  -- Copied when asking, so later edits don't rewrite history.
  salon_name text not null,
  customer_name text not null,
  customer_phone text not null,
  gender text not null check (gender in ('female', 'male', 'private')),
  service_name text not null,
  staff_name text not null,
  price integer not null,
  duration integer not null,
  date date not null,
  start_time time not null,
  declined boolean not null default false,
  -- The latest offer. Rejected means it ran out before it was paid.
  booking_id uuid unique references public.bookings on delete set null,
  unread_by_salon boolean not null default true,
  unread_by_customer boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.inquiries (salon_id);
create index on public.inquiries (customer_id);
create index on public.inquiries (service_id);
create index on public.inquiries (staff_id);

create table public.messages (
  id bigint generated always as identity primary key,
  inquiry_id uuid not null references public.inquiries on delete cascade,
  -- A note is written by the functions below, for example when an offer is made or paid.
  sender text not null check (sender in ('customer', 'salon', 'note')),
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.messages (inquiry_id, id);

alter table public.inquiries enable row level security;
alter table public.messages enable row level security;
revoke all on public.inquiries, public.messages from anon, authenticated;
-- Everything is written through the functions below. Not even an administrator reads other people's chats.
grant select on public.inquiries, public.messages to authenticated;
create policy "The customer and the salon" on public.inquiries for select to authenticated
  using (customer_id = (select auth.uid()) or salon_id in (select private.my_salons()));
create policy "Whoever sees the inquiry" on public.messages for select to authenticated
  using (inquiry_id in (select id from public.inquiries));

/* ---------- Offers that run out ---------- */

-- Accepted, not paid yet, and still in time. The same rule is in src/lib/availability.ts.
create function private.offer_live(b public.bookings) returns boolean
language sql stable set search_path = '' as $$
  select b.status = 'pending' and b.created_at > now() - interval '24 hours' and lower(b.during) > private.now_local();
$$;

-- Everything that takes time comes through here first, so it also frees the time of offers that ran out.
create or replace function private.lock_calendar(p_salon uuid) returns void
language plpgsql volatile set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_salon::text, 0));
  update public.bookings b set status = 'rejected'
    where b.salon_id = p_salon and b.status = 'pending' and not private.offer_live(b);
end $$;

create or replace function private.calendar(p_staff uuid, p_date date)
returns table (id uuid, kind text, label text, starts integer, ends integer, done boolean)
language sql stable security definer set search_path = '' as $$
  select b.id, 'booking', b.customer_name, private.minutes(b.start_time), private.minutes(b.start_time) + b.duration,
    b.status = 'completed'
  from public.bookings b
  where b.staff_id = p_staff and b.date = p_date
    and (b.status in ('confirmed', 'completed') or private.offer_live(b))
  union all
  select k.id, k.kind, case when k.kind = 'closed' then 'Closed time' else coalesce(nullif(k.name, ''), 'A booking') end,
    private.minutes(k.start_time), private.minutes(k.start_time) + k.duration, false
  from public.blocks k
  where k.staff_id = p_staff and k.date = p_date;
$$;

create or replace function public.busy_times(p_slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  with salon as (select id from public.salons where slug = p_slug and status = 'approved'),
  taken as (
    select b.staff_id, b.date, b.start_time, b.duration from public.bookings b
    where b.salon_id = (select id from salon) and b.staff_id is not null
      and (b.status in ('confirmed', 'completed') or private.offer_live(b))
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

-- As before, except that a salon choosing for itself may use the time kept for walk-ins.
drop function private.slot_ok(uuid, integer, date, time);
create function private.slot_ok(
  p_staff uuid, p_duration integer, p_date date, p_time time, p_by_salon boolean default false
) returns boolean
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
        p_by_salon
        or p_date > private.now_local()::date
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

-- An unpaid offer only changes through the functions below. Otherwise a salon could confirm one nobody paid for.
create or replace function public.set_booking_status(p_booking uuid, p_status public.booking_status) returns void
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
  if b.status = 'confirmed' then
    v_ok := (b.customer_id = auth.uid() and p_status = 'cancelled' and v_upcoming)
      or (b.salon_id in (select private.my_salons())
        and (p_status = 'cancelled' or (p_status = 'completed' and not v_upcoming)));
  end if;
  if v_ok is not true then raise exception 'A % booking can''t be changed to % now.', b.status, p_status; end if;
  update public.bookings set status = p_status where id = p_booking;
end $$;

/* ---------- Asking and chatting ---------- */

create function private.add_note(p_inquiry uuid, p_text text) returns void
language sql volatile set search_path = '' as $$
  insert into public.messages (inquiry_id, sender, text) values (p_inquiry, 'note', p_text);
$$;

-- The caller's own salon's inquiry, with that salon's calendar locked.
create function private.my_inquiry(p_inquiry uuid) returns public.inquiries
language plpgsql security definer set search_path = '' as $$
declare q public.inquiries;
begin
  select * into q from public.inquiries where id = p_inquiry and salon_id in (select private.my_salons());
  if not found then raise exception 'This inquiry is no longer here.' using errcode = '42501'; end if;
  perform private.lock_calendar(q.salon_id);
  -- Read again now that nothing else can change it.
  select * into q from public.inquiries where id = p_inquiry for update;
  if not found then raise exception 'This inquiry is no longer here.' using errcode = '42501'; end if;
  return q;
end $$;

-- Asks a named person about a service. Nothing is held until they accept.
create function public.send_inquiry(
  p_service uuid, p_staff uuid, p_date date, p_time time, p_gender text, p_text text
) returns public.inquiries
language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.profiles;
  v_salon public.salons;
  v_service public.services;
  v_staff public.staff;
  q public.inquiries;
begin
  select * into v_customer from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'Please log in to send an inquiry.' using errcode = '42501'; end if;
  if v_customer.status = 'suspended' then
    raise exception 'This account has been suspended. Please contact support.' using errcode = '42501';
  end if;
  if p_gender is null or p_gender not in ('female', 'male', 'private') then
    raise exception 'Please choose female, male or don''t want to say.';
  end if;
  if p_text is null or char_length(btrim(p_text)) not between 3 and 1000 then
    raise exception 'Please write a short message.';
  end if;
  select * into v_service from public.services where id = p_service;
  select * into v_salon from public.salons where id = v_service.salon_id and status = 'approved';
  if not found then raise exception 'This service is no longer available. Please choose another.'; end if;
  select m.* into v_staff from public.staff m
    join public.staff_services l on l.staff_id = m.id and l.service_id = p_service
    where m.id = p_staff;
  if not found then raise exception 'This service is no longer available. Please choose another.'; end if;
  if not private.slot_ok(p_staff, v_service.duration, p_date, p_time)
    or not private.is_free(p_staff, p_date, private.minutes(p_time), private.minutes(p_time) + v_service.duration) then
    raise exception 'That time has just been taken. Please pick another time.';
  end if;

  update public.profiles set gender = p_gender where id = v_customer.id;
  insert into public.inquiries (
    salon_id, customer_id, service_id, staff_id, salon_name, customer_name, customer_phone, gender, service_name,
    staff_name, price, duration, date, start_time
  ) values (
    v_salon.id, v_customer.id, v_service.id, v_staff.id, v_salon.name, v_customer.name, v_customer.phone, p_gender,
    v_service.name, v_staff.name, v_service.price, v_service.duration, p_date, p_time
  ) returning * into q;
  insert into public.messages (inquiry_id, sender, text) values (q.id, 'customer', btrim(p_text));
  return q;
end $$;

create function public.send_message(p_inquiry uuid, p_text text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  q public.inquiries;
  v_salon boolean;
begin
  select * into q from public.inquiries
    where id = p_inquiry and (customer_id = auth.uid() or salon_id in (select private.my_salons())) for update;
  if not found then raise exception 'This inquiry is no longer here.' using errcode = '42501'; end if;
  v_salon := q.salon_id in (select private.my_salons());
  if not v_salon and exists (select 1 from public.profiles where id = auth.uid() and status = 'suspended') then
    raise exception 'This account has been suspended. Please contact support.' using errcode = '42501';
  end if;
  if p_text is null or char_length(btrim(p_text)) not between 1 and 1000 then
    raise exception 'Write a message of up to 1,000 letters.';
  end if;
  insert into public.messages (inquiry_id, sender, text)
    values (q.id, case when v_salon then 'salon' else 'customer' end, btrim(p_text));
  update public.inquiries set
    unread_by_salon = unread_by_salon or not v_salon,
    unread_by_customer = unread_by_customer or v_salon
  where id = q.id;
end $$;

create function public.mark_read(p_inquiry uuid) returns void
language sql security definer set search_path = '' as $$
  update public.inquiries set
    unread_by_salon = unread_by_salon and salon_id not in (select private.my_salons()),
    unread_by_customer = unread_by_customer and customer_id is distinct from auth.uid()
  where id = p_inquiry and (customer_id = auth.uid() or salon_id in (select private.my_salons()));
$$;

/* ---------- Agreeing and paying ---------- */

-- The salon says yes. The time is held in the calendar until the customer pays.
create function public.accept_inquiry(p_inquiry uuid, p_date date, p_time time, p_duration integer, p_price integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  q public.inquiries := private.my_inquiry(p_inquiry);
  v_status public.booking_status;
  v_booking uuid;
begin
  select status into v_status from public.bookings where id = q.booking_id;
  if v_status in ('pending', 'confirmed', 'completed') then raise exception 'You already accepted this.'; end if;
  if not exists (select 1 from public.salons where id = q.salon_id and status = 'approved') then
    raise exception 'Your salon isn''t live, so it can''t take bookings now.';
  end if;
  if q.staff_id is null then raise exception '% has left the salon, so this can''t be accepted.', q.staff_name; end if;
  if p_price is null or p_price not between 100 and 1000000 then
    raise exception 'Enter a price of LKR 100 or more.';
  end if;
  if p_duration is null or p_duration not between 5 and 720 then raise exception 'Choose how long it takes.'; end if;
  if not private.slot_ok(q.staff_id, p_duration, p_date, p_time, true)
    or not private.is_free(q.staff_id, p_date, private.minutes(p_time), private.minutes(p_time) + p_duration) then
    raise exception 'This time is not free. Please pick another time.';
  end if;

  -- An earlier offer that ran out was never a booking.
  delete from public.bookings where id = q.booking_id and status = 'rejected';
  insert into public.bookings (
    salon_id, customer_id, service_id, staff_id, salon_name, customer_name, customer_phone, service_name, staff_name,
    duration, price, fee, date, start_time, status, type
  ) values (
    q.salon_id, q.customer_id, q.service_id, q.staff_id, q.salon_name, q.customer_name, q.customer_phone,
    q.service_name, q.staff_name, p_duration, p_price, 50, p_date, p_time, 'pending', 'request'
  ) returning id into v_booking;
  update public.inquiries set booking_id = v_booking, declined = false, unread_by_customer = true where id = q.id;
  perform private.add_note(q.id, format('%s said yes: %s, %s, LKR %s', q.staff_name,
    to_char(p_date, 'FMDy FMDD Mon'), private.clock(private.minutes(p_time)), to_char(p_price, 'FM9,999,999')));
end $$;

-- Takes back an offer nobody has paid for. The salon can accept again with new details.
create function public.withdraw_offer(p_inquiry uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.inquiries := private.my_inquiry(p_inquiry);
begin
  delete from public.bookings where id = q.booking_id and status = 'pending';
  if not found then raise exception 'The customer has already paid, or the offer has ended.'; end if;
  update public.inquiries set unread_by_customer = true where id = q.id;
  perform private.add_note(q.id, format('%s is changing the offer. Please wait.', q.staff_name));
end $$;

create function public.decline_inquiry(p_inquiry uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare q public.inquiries := private.my_inquiry(p_inquiry);
begin
  if q.booking_id is not null or q.declined then raise exception 'You already answered this.'; end if;
  update public.inquiries set declined = true, unread_by_customer = true where id = q.id;
  perform private.add_note(q.id, format('Sorry, %s can''t do this one.', q.staff_name));
end $$;

-- Takes the offer the customer was looking at, so nobody pays for one that has since changed.
-- Payment is simulated. A real provider must confirm the money before this runs.
create function public.pay_offer(p_booking uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  b public.bookings;
  v_inquiry uuid;
  v_status public.customer_status;
begin
  select status into v_status from public.profiles where id = auth.uid() for share;
  if v_status is distinct from 'active' then
    raise exception 'This account has been suspended. Please contact support.' using errcode = '42501';
  end if;
  select * into b from public.bookings where id = p_booking and customer_id = auth.uid();
  if found then
    perform private.lock_calendar(b.salon_id);
    select * into b from public.bookings where id = p_booking for update;
  end if;
  if b.status is distinct from 'pending'
    or not exists (select 1 from public.salons where id = b.salon_id and status = 'approved') then
    raise exception 'This offer has ended or changed. Send a message to ask again.';
  end if;
  update public.bookings set status = 'confirmed' where id = b.id;
  update public.inquiries set unread_by_salon = true where booking_id = b.id returning id into v_inquiry;
  perform private.add_note(v_inquiry,
    format('Paid LKR %s. The booking is confirmed.', to_char(b.price + b.fee, 'FM9,999,999')));
end $$;

/* ---------- Deleting an account also removes its chats and unpaid offers ---------- */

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

  delete from public.bookings where customer_id = v_id and status in ('pending', 'rejected');
  update public.bookings set status = 'cancelled'
    where customer_id = v_id and status = 'confirmed' and lower(during) > private.now_local();
  update public.reviews set author = 'Former customer'
    where booking_id in (select id from public.bookings where customer_id = v_id);
  update public.bookings set customer_name = 'Deleted customer', customer_phone = '' where customer_id = v_id;
  -- Also removes the profile, its inquiries and chats, and every open session.
  delete from auth.users where id = v_id;
end $$;

/* ---------- Who can call what ---------- */

revoke execute on function
  private.offer_live(public.bookings), private.slot_ok(uuid, integer, date, time, boolean), private.add_note(uuid, text),
  private.my_inquiry(uuid), public.send_inquiry(uuid, uuid, date, time, text, text), public.send_message(uuid, text),
  public.mark_read(uuid), public.accept_inquiry(uuid, date, time, integer, integer), public.withdraw_offer(uuid),
  public.decline_inquiry(uuid), public.pay_offer(uuid)
from public, anon, authenticated;
grant execute on function
  public.send_inquiry(uuid, uuid, date, time, text, text), public.send_message(uuid, text), public.mark_read(uuid),
  public.accept_inquiry(uuid, date, time, integer, integer), public.withdraw_offer(uuid), public.decline_inquiry(uuid),
  public.pay_offer(uuid)
to authenticated;

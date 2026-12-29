-- SalonConnect: tables, constraints and who can see what.
-- Anything a browser must not decide (prices, statuses, publishing) has no write access here;
-- it goes through the functions in the next migration.

create extension if not exists btree_gist with schema extensions;

-- Nothing new is reachable from the API until it is granted on purpose.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

create schema private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create type public.category as enum ('hair', 'colour', 'beauty', 'skin', 'nails', 'bridal', 'mens', 'spa');
create type public.booking_mode as enum ('auto', 'manual');
create type public.salon_status as enum ('draft', 'approved', 'suspended');
create type public.booking_status as enum ('pending', 'confirmed', 'completed', 'cancelled', 'rejected');
create type public.booking_type as enum ('instant', 'request');
create type public.customer_status as enum ('active', 'suspended');
create type public.enquiry_status as enum ('new', 'accepted', 'declined');
create type public.salon_theme as enum ('rose', 'sage', 'ocean', 'plum', 'terracotta', 'bronze', 'midnight');

/* ---------- People ---------- */

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null default '',
  name text not null default '' check (char_length(name) <= 100),
  phone text not null default '' check (phone = '' or regexp_replace(phone, '[\s-]', '', 'g') ~ '^(0|\+94)\d{9}$'),
  city text not null default '' check (char_length(city) <= 60),
  status public.customer_status not null default 'active',
  created_at timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

/* ---------- Salons ---------- */

create table public.salons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (char_length(slug) between 3 and 40 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 100),
  tagline text not null default '' check (char_length(tagline) <= 160),
  description text not null default '' check (char_length(description) <= 2000),
  city text not null default '' check (char_length(city) <= 60),
  area text not null default '' check (char_length(area) <= 80),
  address text not null default '' check (char_length(address) <= 200),
  phone text not null default '',
  email text not null default '' check (char_length(email) <= 200),
  cover text not null default '' check (cover = '' or cover ~ '^https://'),
  gallery text[] not null default '{}' check (cardinality(gallery) <= 8),
  rating numeric(2, 1) not null default 0 check (rating between 0 and 5),
  review_count integer not null default 0 check (review_count >= 0),
  featured boolean not null default false,
  booking_mode public.booking_mode not null default 'auto',
  theme public.salon_theme not null default 'rose',
  status public.salon_status not null default 'draft',
  created_at timestamptz not null default now(),
  published_at timestamptz,
  -- A draft may be incomplete. A live salon may not become so, whoever edits it.
  constraint live_salon_is_complete check (
    status = 'draft' or (
      char_length(trim(description)) >= 20
      and char_length(trim(area)) >= 2
      and char_length(trim(address)) >= 5
      and cover <> ''
      and regexp_replace(phone, '[\s-]', '', 'g') ~ '^(0|\+94)\d{9}$'
    )
  )
);
comment on table public.salons is 'Public information only. Verification and owner details are in salon_private.';

create table public.salon_private (
  salon_id uuid primary key references public.salons on delete cascade,
  owner_name text not null default '' check (char_length(owner_name) <= 100),
  owner_email text not null default '' check (char_length(owner_email) <= 200),
  registration_no text not null default '' check (char_length(registration_no) <= 60),
  registration_checked boolean not null default false,
  owner_checked boolean not null default false,
  premises_checked boolean not null default false
);
create unique index salon_private_registration_no_key on public.salon_private (lower(trim(registration_no)))
  where registration_no <> '';

create table public.salon_members (
  salon_id uuid not null references public.salons on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (salon_id, user_id)
);
create index on public.salon_members (user_id);

create table public.salon_hours (
  salon_id uuid not null references public.salons on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  opens time not null,
  closes time not null,
  closed boolean not null default false,
  primary key (salon_id, weekday),
  check (closed or closes > opens)
);
comment on column public.salon_hours.weekday is '0 = Sunday';

create table public.services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  name text not null check (char_length(name) <= 100),
  description text not null default '' check (char_length(description) <= 500),
  category public.category not null,
  price integer not null check (price between 0 and 1000000),
  duration integer not null check (duration between 0 and 480),
  position integer not null default 0,
  unique (id, salon_id)
);
create index on public.services (salon_id);
comment on column public.services.price is 'LKR';
comment on column public.services.duration is 'Minutes';

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  name text not null check (char_length(name) <= 100),
  title text not null default '' check (char_length(title) <= 100),
  days smallint[] not null default '{}' check (days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  starts time not null,
  ends time not null,
  position integer not null default 0,
  unique (id, salon_id),
  check (ends > starts)
);
create index on public.staff (salon_id);

-- salon_id is part of both keys, so staff can never be linked to another salon's service.
create table public.staff_services (
  salon_id uuid not null,
  staff_id uuid not null,
  service_id uuid not null,
  primary key (staff_id, service_id),
  foreign key (staff_id, salon_id) references public.staff (id, salon_id) on delete cascade,
  foreign key (service_id, salon_id) references public.services (id, salon_id) on delete cascade
);
create index on public.staff_services (service_id, salon_id);
create index on public.staff_services (salon_id);

/* ---------- Bookings ---------- */

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default 'SC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  salon_id uuid not null references public.salons,
  customer_id uuid references public.profiles on delete set null,
  service_id uuid references public.services on delete set null,
  staff_id uuid references public.staff on delete set null,
  -- Copied when booking, so later edits don't rewrite history.
  salon_name text not null,
  customer_name text not null,
  service_name text not null,
  staff_name text not null,
  duration integer not null check (duration > 0),
  price integer not null check (price >= 0),
  fee integer not null check (fee >= 0),
  date date not null,
  start_time time not null,
  during tsrange not null generated always as (
    tsrange(date + start_time, date + start_time + duration * interval '1 minute')
  ) stored,
  status public.booking_status not null,
  type public.booking_type not null,
  created_at timestamptz not null default now(),
  -- One person cannot have two overlapping appointments, even if both are booked at the same instant.
  constraint no_double_booking exclude using gist (staff_id with =, during with &&)
    where (status in ('pending', 'confirmed', 'completed'))
);
comment on column public.bookings.date is 'Local date in Sri Lanka';
create index on public.bookings (salon_id, date);
create index on public.bookings (customer_id);
create index on public.bookings (service_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references public.salons on delete cascade,
  booking_id uuid unique references public.bookings on delete set null,
  author text not null check (char_length(author) between 1 and 100),
  rating smallint not null check (rating between 1 and 5),
  service text not null default '',
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.reviews (salon_id);

/* ---------- Admin ---------- */

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  salon_name text not null check (char_length(salon_name) between 2 and 100),
  contact_name text not null check (char_length(contact_name) between 2 and 100),
  phone text not null check (regexp_replace(phone, '[\s-]', '', 'g') ~ '^(0|\+94)\d{9}$'),
  email text not null check (char_length(email) <= 200 and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  city text not null check (char_length(city) between 1 and 60),
  message text not null check (char_length(message) between 10 and 2000),
  status public.enquiry_status not null default 'new',
  created_at timestamptz not null default now()
);

-- No foreign keys: the record must outlive whatever it describes.
create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  actor_email text not null default '',
  action text not null,
  subject_id uuid,
  subject_name text not null default '',
  detail jsonb not null default '{}'
);

/* ---------- Who is asking ---------- */

-- Admins must also have passed the authenticator code (aal2) in this session.
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal' = 'aal2', false)
    and exists (select 1 from public.admins where user_id = auth.uid());
$$;

create function private.my_salons() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select salon_id from public.salon_members where user_id = auth.uid();
$$;

grant execute on function private.is_admin(), private.my_salons() to anon, authenticated;

/* ---------- Row Level Security ---------- */

alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.salons enable row level security;
alter table public.salon_private enable row level security;
alter table public.salon_members enable row level security;
alter table public.salon_hours enable row level security;
alter table public.services enable row level security;
alter table public.staff enable row level security;
alter table public.staff_services enable row level security;
alter table public.bookings enable row level security;
alter table public.reviews enable row level security;
alter table public.enquiries enable row level security;
alter table public.audit_log enable row level security;

revoke all on all tables in schema public from anon, authenticated;

grant select on public.salons, public.salon_hours, public.services, public.staff, public.staff_services, public.reviews
  to anon, authenticated;
grant select on public.profiles, public.admins, public.salon_private, public.salon_members, public.bookings,
  public.enquiries, public.audit_log to authenticated;

create policy "Live salons are public; owners and admins see theirs" on public.salons for select to anon, authenticated
  using (status = 'approved' or id in (select private.my_salons()) or (select private.is_admin()));

-- These follow the salon: the subquery is itself filtered by the policy above.
create policy "Visible with the salon" on public.salon_hours for select to anon, authenticated
  using (salon_id in (select id from public.salons));
create policy "Visible with the salon" on public.services for select to anon, authenticated
  using (salon_id in (select id from public.salons));
create policy "Visible with the salon" on public.staff for select to anon, authenticated
  using (salon_id in (select id from public.salons));
create policy "Visible with the salon" on public.staff_services for select to anon, authenticated
  using (salon_id in (select id from public.salons));
create policy "Visible with the salon" on public.reviews for select to anon, authenticated
  using (salon_id in (select id from public.salons));

create policy "Own profile, or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy "Admins, and your own row" on public.admins for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "Admins only" on public.salon_private for select to authenticated
  using ((select private.is_admin()));
create policy "Own memberships, or admin" on public.salon_members for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy "The customer, the salon, or admin" on public.bookings for select to authenticated
  using (
    customer_id = (select auth.uid())
    or salon_id in (select private.my_salons())
    or (select private.is_admin())
  );
create policy "Admins only" on public.enquiries for select to authenticated
  using ((select private.is_admin()));
create policy "Admins only" on public.audit_log for select to authenticated
  using ((select private.is_admin()));

/* ---------- Direct writes ---------- */

-- Column grants decide which fields; policies decide which rows.
grant update (name, phone, city) on public.profiles to authenticated;
create policy "Own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Name, address, web address, email and status are left out: those were verified.
grant update (tagline, description, phone, cover, gallery, booking_mode) on public.salons to authenticated;
create policy "Owners edit their salon" on public.salons for update to authenticated
  using (id in (select private.my_salons())) with check (id in (select private.my_salons()));

grant update (opens, closes, closed) on public.salon_hours to authenticated;
create policy "Owners edit their hours" on public.salon_hours for update to authenticated
  using (salon_id in (select private.my_salons())) with check (salon_id in (select private.my_salons()));

grant insert, delete on public.services, public.staff, public.staff_services to authenticated;
grant update (name, description, category, price, duration, position) on public.services to authenticated;
grant update (name, title, days, starts, ends, position) on public.staff to authenticated;

create policy "Owners add services" on public.services for insert to authenticated
  with check (salon_id in (select private.my_salons()));
create policy "Owners edit services" on public.services for update to authenticated
  using (salon_id in (select private.my_salons())) with check (salon_id in (select private.my_salons()));
create policy "Owners delete services" on public.services for delete to authenticated
  using (salon_id in (select private.my_salons()));

create policy "Owners add staff" on public.staff for insert to authenticated
  with check (salon_id in (select private.my_salons()));
create policy "Owners edit staff" on public.staff for update to authenticated
  using (salon_id in (select private.my_salons())) with check (salon_id in (select private.my_salons()));
create policy "Owners delete staff" on public.staff for delete to authenticated
  using (salon_id in (select private.my_salons()));

create policy "Owners assign services" on public.staff_services for insert to authenticated
  with check (salon_id in (select private.my_salons()));
create policy "Owners unassign services" on public.staff_services for delete to authenticated
  using (salon_id in (select private.my_salons()));

-- Anyone can ask to join. The status column is not granted, so an enquiry always starts as new.
grant insert (salon_name, contact_name, phone, email, city, message) on public.enquiries to anon, authenticated;
create policy "Anyone can ask to join" on public.enquiries for insert to anon, authenticated
  with check (status = 'new');
grant update (status) on public.enquiries to authenticated;
create policy "Admins answer enquiries" on public.enquiries for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

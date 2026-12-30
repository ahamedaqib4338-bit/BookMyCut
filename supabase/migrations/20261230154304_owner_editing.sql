-- Owners editing their own salon. These functions run with the owner's own rights, so the policies and column
-- grants in the first migration still decide what may change. They exist so each save is all or nothing.

alter table public.salons add column lead_slots smallint not null default 2 check (lead_slots between 1 and 4);
comment on column public.salons.lead_slots is 'Half-hour slots from the running one until online booking starts. Keeps room for walk-ins.';
grant update (lead_slots) on public.salons to authenticated;
grant update (instant) on public.services to authenticated;

create function public.save_salon_profile(p_salon uuid, p_profile jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  update public.salons set
    tagline = trim(p_profile ->> 'tagline'),
    description = trim(p_profile ->> 'description'),
    phone = trim(p_profile ->> 'phone'),
    cover = p_profile ->> 'cover',
    gallery = array(select jsonb_array_elements_text(p_profile -> 'gallery'))
  where id = p_salon and id in (select private.my_salons());
  if not found then raise exception 'You can''t edit this salon.' using errcode = '42501'; end if;

  update public.salon_hours t set
    opens = (h ->> 'open')::time, closes = (h ->> 'close')::time, closed = (h ->> 'closed')::boolean
  from jsonb_array_elements(p_profile -> 'hours') with ordinality as x (h, n)
  where t.salon_id = p_salon and t.weekday = n - 1;
end $$;

-- A null id adds a service. p_staff is everyone who performs it.
create function public.save_service(p_salon uuid, p_service jsonb, p_staff uuid[]) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := (p_service ->> 'id')::uuid;
begin
  if p_salon not in (select private.my_salons()) then
    raise exception 'You can''t edit this salon.' using errcode = '42501';
  end if;
  if v_id is null then
    insert into public.services (salon_id, name, description, category, price, duration, instant, position)
    values (
      p_salon, trim(p_service ->> 'name'), trim(p_service ->> 'description'),
      (p_service ->> 'category')::public.category, (p_service ->> 'price')::integer,
      (p_service ->> 'duration')::integer, (p_service ->> 'instant')::boolean,
      (select coalesce(max(position), 0) + 1 from public.services where salon_id = p_salon)
    ) returning id into v_id;
  else
    update public.services set
      name = trim(p_service ->> 'name'), description = trim(p_service ->> 'description'),
      category = (p_service ->> 'category')::public.category, price = (p_service ->> 'price')::integer,
      duration = (p_service ->> 'duration')::integer, instant = (p_service ->> 'instant')::boolean
    where id = v_id and salon_id = p_salon;
    if not found then raise exception 'This service no longer exists.'; end if;
  end if;

  delete from public.staff_services where service_id = v_id and staff_id <> all (p_staff);
  insert into public.staff_services (salon_id, staff_id, service_id)
  select p_salon, m, v_id from unnest(p_staff) m on conflict do nothing;
  return v_id;
end $$;

-- A null id adds a person. p_services is everything they perform.
create function public.save_staff(p_salon uuid, p_member jsonb, p_services uuid[]) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := (p_member ->> 'id')::uuid;
  v_days smallint[] := array(select d::smallint from jsonb_array_elements_text(p_member -> 'days') d);
begin
  if p_salon not in (select private.my_salons()) then
    raise exception 'You can''t edit this salon.' using errcode = '42501';
  end if;
  if v_id is null then
    insert into public.staff (salon_id, name, title, days, starts, ends, position)
    values (
      p_salon, trim(p_member ->> 'name'), trim(p_member ->> 'title'), v_days,
      (p_member ->> 'start')::time, (p_member ->> 'end')::time,
      (select coalesce(max(position), 0) + 1 from public.staff where salon_id = p_salon)
    ) returning id into v_id;
  else
    update public.staff set
      name = trim(p_member ->> 'name'), title = trim(p_member ->> 'title'), days = v_days,
      starts = (p_member ->> 'start')::time, ends = (p_member ->> 'end')::time
    where id = v_id and salon_id = p_salon;
    if not found then raise exception 'This person is no longer on the team.'; end if;
  end if;

  delete from public.staff_services where staff_id = v_id and service_id <> all (p_services);
  insert into public.staff_services (salon_id, staff_id, service_id)
  select p_salon, v_id, s from unnest(p_services) s on conflict do nothing;
  return v_id;
end $$;

revoke execute on function
  public.save_salon_profile(uuid, jsonb), public.save_service(uuid, jsonb, uuid[]), public.save_staff(uuid, jsonb, uuid[])
from public, anon;
grant execute on function
  public.save_salon_profile(uuid, jsonb), public.save_service(uuid, jsonb, uuid[]), public.save_staff(uuid, jsonb, uuid[])
to authenticated;

-- Salon photos. One public folder per salon, named after the salon's id: <salon>/<photo>.jpg and <photo>-small.jpg.
-- Everyone can look. Only that salon's owner and administrators can add or remove.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('salon-photos', 'salon-photos', true, 2097152, array['image/jpeg']);

create function private.my_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select private.is_admin())
    or split_part(p_name, '/', 1) in (select s::text from private.my_salons() s);
$$;

-- 60 files is 30 photos: the cover, 8 in the gallery, and room for ones not saved yet.
create function private.can_add_photo(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.my_photo(p_name)
    and p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(-small)?\.jpg$'
    and (
      select count(*) from storage.objects
      where bucket_id = 'salon-photos' and name like split_part(p_name, '/', 1) || '/%'
    ) < 60;
$$;

revoke execute on function private.my_photo(text), private.can_add_photo(text) from public, anon;
grant execute on function private.my_photo(text), private.can_add_photo(text) to authenticated;

create policy "Salon photos: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'salon-photos' and private.can_add_photo(name));
create policy "Salon photos: list" on storage.objects for select to authenticated
  using (bucket_id = 'salon-photos' and private.my_photo(name));
create policy "Salon photos: remove" on storage.objects for delete to authenticated
  using (bucket_id = 'salon-photos' and private.my_photo(name));

-- As before, but a new salon can take the id its photos were uploaded under.
create or replace function public.save_salon(p_salon jsonb, p_enquiry uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := nullif(p_salon ->> 'id', '')::uuid;
  v_new boolean := v_id is null;
  v_status public.salon_status;
  v_constraint text;
begin
  perform private.require_admin();

  if v_new then
    insert into public.salons (id, slug, name)
    values (
      coalesce((p_salon ->> 'newId')::uuid, gen_random_uuid()), p_salon ->> 'slug', trim(p_salon ->> 'name')
    ) returning id into v_id;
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
    booking_mode = coalesce((p_salon ->> 'bookingMode')::public.booking_mode, booking_mode),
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
  insert into public.services as t (id, salon_id, name, description, category, price, duration, instant, position)
  select (x ->> 'id')::uuid, v_id, trim(x ->> 'name'), coalesce(x ->> 'description', ''),
    (x ->> 'category')::public.category, (x ->> 'price')::integer, (x ->> 'duration')::integer,
    (x ->> 'instant')::boolean, n
  from jsonb_array_elements(p_salon -> 'services') with ordinality as r (x, n)
  on conflict (id) do update set
    name = excluded.name, description = excluded.description, category = excluded.category,
    price = excluded.price, duration = excluded.duration, instant = excluded.instant, position = excluded.position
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

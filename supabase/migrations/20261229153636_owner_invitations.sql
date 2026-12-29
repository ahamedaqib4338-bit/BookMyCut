-- A salon owner gets their login through a one-time link that an admin creates and sends.
-- Only a hash of the link is stored, and it works only for the verified owner's email address.

create table public.invitations (
  salon_id uuid primary key references public.salons on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days'
);
alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
grant select (salon_id, created_at, expires_at) on public.invitations to authenticated;
create policy "Admins only" on public.invitations for select to authenticated
  using ((select private.is_admin()));

create function private.hash_token(p_token text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;

-- Returns the secret part of the link. It can't be read again; a new one replaces it.
create function public.create_invitation(p_salon uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_status public.salon_status;
  v_email text;
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform private.require_admin();
  select s.name, s.status, p.owner_email into v_name, v_status, v_email
  from public.salons s left join public.salon_private p on p.salon_id = s.id
  where s.id = p_salon;
  if not found then raise exception 'That salon no longer exists.'; end if;
  if v_status <> 'approved' then raise exception 'Publish the salon before inviting its owner.'; end if;
  if coalesce(v_email, '') = '' then raise exception 'Add the owner''s email address first.'; end if;

  insert into public.invitations (salon_id, token_hash) values (p_salon, private.hash_token(v_token))
  on conflict (salon_id) do update set
    token_hash = excluded.token_hash, created_at = excluded.created_at, expires_at = excluded.expires_at;
  perform private.log('owner invited', p_salon, v_name, jsonb_build_object('email', v_email));
  return v_token;
end $$;

-- What the invitation page shows. Only someone holding the link can ask.
create function public.invitation_details(p_token text) returns table (salon_name text, owner_name text, email text)
language sql stable security definer set search_path = '' as $$
  select s.name, p.owner_name, p.owner_email
  from public.invitations i
  join public.salons s on s.id = i.salon_id
  join public.salon_private p on p.salon_id = i.salon_id
  where i.token_hash = private.hash_token(p_token) and i.expires_at > now();
$$;

-- Links the signed-in account to the salon and uses up the invitation. Returns the salon's web address.
create function public.accept_invitation(p_token text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_salon uuid;
  v_slug text;
  v_name text;
begin
  select salon_id into v_salon from public.invitations
  where token_hash = private.hash_token(p_token) and expires_at > now() for update;
  if not found then
    raise exception 'This invitation has expired or was already used. Ask SalonConnect for a new link.';
  end if;
  if not exists (
    select 1 from auth.users u join public.salon_private p on p.salon_id = v_salon
    where u.id = auth.uid() and u.email_confirmed_at is not null and lower(u.email) = p.owner_email
  ) then
    raise exception 'This invitation is for a different email address.';
  end if;

  -- One owner login per salon: a new owner replaces the previous one.
  delete from public.salon_members where salon_id = v_salon and user_id <> auth.uid();
  insert into public.salon_members (salon_id, user_id) values (v_salon, auth.uid()) on conflict do nothing;
  delete from public.invitations where salon_id = v_salon;
  select slug, name into v_slug, v_name from public.salons where id = v_salon;
  perform private.log('owner joined', v_salon, v_name);
  return v_slug;
end $$;

create function public.remove_owner_access(p_salon uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  perform private.require_admin();
  select name into v_name from public.salons where id = p_salon;
  if not found then raise exception 'That salon no longer exists.'; end if;
  delete from public.salon_members where salon_id = p_salon;
  delete from public.invitations where salon_id = p_salon;
  perform private.log('owner access removed', p_salon, v_name);
end $$;

-- Covers the foreign key the performance check pointed out.
create index on public.staff_services (staff_id, salon_id);

revoke execute on function private.hash_token(text), public.create_invitation(uuid), public.invitation_details(text),
  public.accept_invitation(text), public.remove_owner_access(uuid) from public, anon, authenticated;
grant execute on function public.invitation_details(text) to anon, authenticated;
grant execute on function public.create_invitation(uuid), public.accept_invitation(text),
  public.remove_owner_access(uuid) to authenticated;

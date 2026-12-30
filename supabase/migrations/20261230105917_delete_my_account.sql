-- Lets a customer delete their own account. Salons keep the visit in their records, without the customer's name.

create function public.delete_my_account() returns void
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
  update public.bookings set customer_name = 'Deleted customer' where customer_id = v_id;
  -- Also removes the profile and every open session.
  delete from auth.users where id = v_id;
end $$;

revoke execute on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;

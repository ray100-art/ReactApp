-- Run once in Supabase SQL Editor after 01_schema.sql. Safe to rerun.
begin;
create table if not exists public.saved_addresses (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 label text not null check (length(trim(label)) between 1 and 30),
 recipient_name text not null check (length(trim(recipient_name)) between 2 and 100),
 phone text not null check (phone ~ '^(\+?254|0)[17][0-9]{8}$'),
 town text not null check (length(trim(town)) between 2 and 100),
 address_details text not null check (length(trim(address_details)) between 5 and 300),
 is_default boolean not null default false,
 created_at timestamptz not null default now()
);
create unique index if not exists saved_addresses_one_default on public.saved_addresses(user_id) where is_default;
alter table public.saved_addresses enable row level security;
drop policy if exists "Read own addresses" on public.saved_addresses;
create policy "Read own addresses" on public.saved_addresses for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.saved_addresses from anon, authenticated;
grant select on public.saved_addresses to authenticated;

-- All writes share a per-user lock: concurrent saves cannot create two defaults.
create or replace function public.save_address(p_id uuid, p_label text, p_name text, p_phone text, p_town text, p_details text, p_default boolean)
returns public.saved_addresses language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_row public.saved_addresses; v_default boolean;
begin
 if v_user is null then raise exception 'Please sign in again'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
 if p_id is not null and not exists(select 1 from public.saved_addresses where id = p_id and user_id = v_user) then
  raise exception 'Address not found';
 end if;
 if p_id is null and (select count(*) from public.saved_addresses where user_id = v_user) >= 20 then
  raise exception 'You can save up to 20 addresses';
 end if;
 v_default := coalesce(p_default, false)
   or not exists(select 1 from public.saved_addresses where user_id = v_user and is_default)
   or exists(select 1 from public.saved_addresses where id = p_id and user_id = v_user and is_default);
 if v_default then update public.saved_addresses set is_default = false where user_id = v_user and is_default; end if;
 if p_id is null then
  insert into public.saved_addresses(user_id,label,recipient_name,phone,town,address_details,is_default)
  values(v_user,trim(p_label),trim(p_name),regexp_replace(p_phone,'[\s-]','','g'),trim(p_town),trim(p_details),v_default) returning * into v_row;
 else
  update public.saved_addresses set label=trim(p_label),recipient_name=trim(p_name),phone=regexp_replace(p_phone,'[\s-]','','g'),town=trim(p_town),address_details=trim(p_details),is_default=v_default
  where id=p_id and user_id=v_user returning * into v_row;
 end if;
 return v_row;
end;
$$;
create or replace function public.delete_address(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
 if v_user is null then raise exception 'Please sign in again'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
 delete from public.saved_addresses where id=p_id and user_id=v_user;
 if not found then raise exception 'Address not found'; end if;
 if not exists(select 1 from public.saved_addresses where user_id=v_user and is_default) then
  update public.saved_addresses set is_default=true where id=(select id from public.saved_addresses where user_id=v_user order by created_at,id limit 1);
 end if;
end;
$$;
revoke all on function public.save_address(uuid,text,text,text,text,text,boolean) from public,anon;
revoke all on function public.delete_address(uuid) from public,anon;
grant execute on function public.save_address(uuid,text,text,text,text,text,boolean) to authenticated;
grant execute on function public.delete_address(uuid) to authenticated;
commit;

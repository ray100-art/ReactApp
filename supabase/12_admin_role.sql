-- Admin role: who may use the admin screens.
-- Run once in the Supabase SQL Editor after 11_restock_cancelled_orders.sql.
--
-- * public.admins lists the accounts that are admins. No one can read or
--   change it from the app: add yourself once, by hand, in the SQL Editor:
--
--     insert into public.admins (user_id)
--     select id from auth.users where email = 'you@example.com';
--
-- * public.is_admin() tells the app (and the security rules) whether the
--   signed-in account is an admin.
-- * Admins can read every order, order item, return request, profile and
--   product (including products that are off sale). Customers still see
--   only their own orders and the products on sale.
-- * Admins change things only through the admin_* functions in the next
--   migrations; each checks public.require_admin() first.
begin;

create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- Is the signed-in account an admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Stops an admin_* function unless an admin called it. Only those functions
-- use it, so the app itself can't call it.
create or replace function public.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Not allowed: this needs an admin account';
  end if;
end;
$$;
revoke execute on function public.require_admin() from public, anon, authenticated;

-- Read access for admins. "(select ...)" makes Postgres check once per query,
-- not once per row.
drop policy if exists "Admins can view all orders" on public.orders;
create policy "Admins can view all orders"
  on public.orders for select to authenticated using ((select public.is_admin()));

drop policy if exists "Admins can view all order items" on public.order_items;
create policy "Admins can view all order items"
  on public.order_items for select to authenticated using ((select public.is_admin()));

drop policy if exists "Admins can view all return requests" on public.return_requests;
create policy "Admins can view all return requests"
  on public.return_requests for select to authenticated using ((select public.is_admin()));

drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles for select to authenticated using ((select public.is_admin()));

drop policy if exists "Admins can view all products" on public.products;
create policy "Admins can view all products"
  on public.products for select to authenticated using ((select public.is_admin()));

commit;

-- Run after 01_schema.sql. Wishlist entries belong to the signed-in customer.
begin;
create table if not exists public.wishlist (
 user_id uuid not null references auth.users(id) on delete cascade,
 product_id text not null references public.products(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key (user_id, product_id)
);
alter table public.wishlist enable row level security;
drop policy if exists "Read own wishlist" on public.wishlist;
create policy "Read own wishlist" on public.wishlist for select to authenticated
 using ((select auth.uid()) = user_id);
revoke all on public.wishlist from anon, authenticated;
grant select on public.wishlist to authenticated;
create or replace function public.set_wishlist(p_product_id text, p_saved boolean)
returns void language plpgsql security definer set search_path='' as $$
declare v_user uuid := auth.uid();
begin
 if v_user is null then raise exception 'Please sign in again'; end if;
 if p_saved is null then raise exception 'Choose a wishlist action'; end if;
 if p_saved then
  perform 1 from public.products where id=p_product_id and is_active for share;
  if not found then raise exception 'Product unavailable'; end if;
  insert into public.wishlist(user_id,product_id) values(v_user,p_product_id) on conflict do nothing;
 else
  delete from public.wishlist where user_id=v_user and product_id=p_product_id;
 end if;
end;
$$;
revoke all on function public.set_wishlist(text,boolean) from public,anon;
grant execute on function public.set_wishlist(text,boolean) to authenticated;
commit;

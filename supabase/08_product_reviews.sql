-- Run after 01_schema.sql. Reviews require a delivered purchase.
begin;
create table if not exists public.product_reviews (
 id uuid primary key default gen_random_uuid(),
 order_item_id bigint not null unique references public.order_items(id),
 product_id text not null references public.products(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 rating integer not null check(rating between 1 and 5),
 body text not null check(length(trim(body)) between 10 and 1000),
 created_at timestamptz not null default now()
);
create index if not exists product_reviews_product_idx on public.product_reviews(product_id,created_at desc);
alter table public.product_reviews enable row level security;
drop policy if exists "Read own reviews" on public.product_reviews;
create policy "Read own reviews" on public.product_reviews for select to authenticated using ((select auth.uid())=user_id);
revoke all on public.product_reviews from anon,authenticated;
grant select on public.product_reviews to authenticated;
create or replace function public.submit_review(p_item_id bigint,p_rating integer,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_product text; v_id uuid;
begin
 if v_user is null then raise exception 'Please sign in again'; end if;
 select i.product_id into v_product from public.order_items i join public.orders o on o.id=i.order_id
 where i.id=p_item_id and o.user_id=v_user and o.status='delivered' for share of o;
 if not found then raise exception 'Only your delivered purchases can be reviewed'; end if;
 perform 1 from public.products where id=v_product for update;
 if exists(select 1 from public.product_reviews where order_item_id=p_item_id) then raise exception 'This purchase has already been reviewed'; end if;
 insert into public.product_reviews(order_item_id,product_id,user_id,rating,body)
 values(p_item_id,v_product,v_user,p_rating,trim(p_body)) returning id into v_id;
 -- Replace demo rating totals for this product with actual submitted reviews.
 update public.products set rating=(select round(avg(rating),1) from public.product_reviews where product_id=v_product),
 review_count=(select count(*) from public.product_reviews where product_id=v_product) where id=v_product;
 return v_id;
end;
$$;
-- Public read exposes only review text, rating and date, never customer/order identifiers.
create or replace function public.get_product_reviews(p_product_id text)
returns table(id uuid,rating integer,body text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select r.id,r.rating,r.body,r.created_at from public.product_reviews r
 join public.products p on p.id=r.product_id
 where r.product_id=p_product_id and p.is_active
 order by r.created_at desc,r.id limit 20;
$$;
revoke all on function public.submit_review(bigint,integer,text) from public,anon;
grant execute on function public.submit_review(bigint,integer,text) to authenticated;
revoke all on function public.get_product_reviews(text) from public;
grant execute on function public.get_product_reviews(text) to anon,authenticated;
commit;

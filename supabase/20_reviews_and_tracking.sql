-- For shoppers: when each step of their order happened, better reviews, and
-- price drops on their wishlist.
-- Run once in the Supabase SQL Editor after 19_reports.sql.
--
-- What it adds:
--   * get_my_order_timeline(order number): the dates an order changed status
--     (shipped, delivered, …), for the shopper who placed it. Only the status
--     and the time: staff notes and who made the change stay private.
--   * Reviews:
--       - product_reviews.updated_at: set when a review is edited
--       - update_review / delete_review: shoppers can change or remove their
--         own reviews. A removed review's purchase can be reviewed again.
--       - product_reviews_page(product, offset): a product's review summary
--         (average, and how many of each star rating) and its reviews, 10 at
--         a time, for "Show more reviews"
--   * wishlist.saved_price: the price when the item was saved, so the
--     wishlist can say "KSh 200 less than when you saved it"
begin;

-- ---------------------------------------------------------------------------
-- Order timeline
-- ---------------------------------------------------------------------------

-- Every status change of one of the caller's own orders, oldest first. An
-- order that isn't theirs (or doesn't exist) gives no rows.
create or replace function public.get_my_order_timeline(p_order_number text)
returns table (status text, changed_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select e.to_status, e.created_at
  from public.order_events e
  join public.orders o on o.id = e.order_id
  where o.order_number = p_order_number
    and o.user_id = (select auth.uid())
  order by e.created_at, e.id;
$$;
revoke all on function public.get_my_order_timeline(text) from public, anon;
grant execute on function public.get_my_order_timeline(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------

alter table public.product_reviews add column if not exists updated_at timestamptz;

-- A product's star rating and review count, worked out again from its real
-- reviews. Used after a review is added, changed or removed.
create or replace function public.refresh_product_rating(p_product_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.products
  set rating = coalesce((select round(avg(r.rating), 1) from public.product_reviews r where r.product_id = p_product_id), 0),
      review_count = (select count(*) from public.product_reviews r where r.product_id = p_product_id)
  where id = p_product_id;
$$;
revoke all on function public.refresh_product_rating(text) from public, anon, authenticated;

-- Change your own review: a new rating and text
create or replace function public.update_review(p_review_id uuid, p_rating integer, p_body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  v_product text;
begin
  if v_user is null then raise exception 'Please sign in again'; end if;
  select product_id into v_product from public.product_reviews where id = p_review_id and user_id = v_user;
  if not found then raise exception 'This review could not be found'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choose a rating from 1 to 5'; end if;
  if p_body is null or length(trim(p_body)) not between 10 and 1000 then
    raise exception 'Write 10 to 1,000 characters about your experience';
  end if;

  -- One review change per product at a time, so the totals stay right
  perform 1 from public.products where id = v_product for update;
  update public.product_reviews
  set rating = p_rating, body = trim(p_body), updated_at = now()
  where id = p_review_id;
  perform public.refresh_product_rating(v_product);
end;
$$;
revoke all on function public.update_review(uuid, integer, text) from public, anon;
grant execute on function public.update_review(uuid, integer, text) to authenticated;

-- Remove your own review
create or replace function public.delete_review(p_review_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user    uuid := auth.uid();
  v_product text;
begin
  if v_user is null then raise exception 'Please sign in again'; end if;
  select product_id into v_product from public.product_reviews where id = p_review_id and user_id = v_user;
  if not found then raise exception 'This review could not be found'; end if;

  perform 1 from public.products where id = v_product for update;
  delete from public.product_reviews where id = p_review_id;
  perform public.refresh_product_rating(v_product);
end;
$$;
revoke all on function public.delete_review(uuid) from public, anon;
grant execute on function public.delete_review(uuid) to authenticated;

-- A product's reviews for its page: the summary, and 10 reviews from p_offset
-- (newest first). Public, like get_product_reviews: the rating, text and
-- dates only, never who wrote it or which order it came from.
create or replace function public.product_reviews_page(p_product_id text, p_offset integer default 0)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with visible as (
    select r.* from public.product_reviews r
    join public.products p on p.id = r.product_id
    where r.product_id = p_product_id and p.is_active
  ),
  page as (
    select * from visible
    order by created_at desc, id
    offset greatest(coalesce(p_offset, 0), 0)
    limit 11 -- one more than shown, to know whether there are more
  )
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'count', (select count(*) from visible),
      'average', (select round(avg(rating), 1) from visible),
      -- How many 1-star, 2-star, … 5-star reviews, in that order
      'ratings', (
        select jsonb_agg((select count(*) from visible v where v.rating = s) order by s)
        from generate_series(1, 5) as s
      )
    ),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', id, 'rating', rating, 'body', body, 'created_at', created_at, 'edited', updated_at is not null
             ) order by created_at desc, id)
      from (select * from page order by created_at desc, id limit 10) shown
    ), '[]'::jsonb),
    'has_more', (select count(*) > 10 from page)
  );
$$;
revoke all on function public.product_reviews_page(text, integer) from public;
grant execute on function public.product_reviews_page(text, integer) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Wishlist price drops
-- ---------------------------------------------------------------------------

alter table public.wishlist add column if not exists saved_price integer;
-- Items saved before today: start from today's price
update public.wishlist w set saved_price = p.price
from public.products p
where p.id = w.product_id and w.saved_price is null;

-- Same as 09_wishlist.sql, and now also remembers the price when saved.
-- Saving an item that's already saved keeps its first price.
create or replace function public.set_wishlist(p_product_id text, p_saved boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user  uuid := auth.uid();
  v_price integer;
begin
  if v_user is null then raise exception 'Please sign in again'; end if;
  if p_saved is null then raise exception 'Choose a wishlist action'; end if;
  if p_saved then
    select price into v_price from public.products where id = p_product_id and is_active for share;
    if not found then raise exception 'Product unavailable'; end if;
    insert into public.wishlist (user_id, product_id, saved_price) values (v_user, p_product_id, v_price)
    on conflict do nothing;
  else
    delete from public.wishlist where user_id = v_user and product_id = p_product_id;
  end if;
end;
$$;
revoke all on function public.set_wishlist(text, boolean) from public, anon;
grant execute on function public.set_wishlist(text, boolean) to authenticated;

commit;

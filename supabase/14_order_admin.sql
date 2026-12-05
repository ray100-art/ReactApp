-- Admin order handling: which orders can ship, status changes, the dashboard.
-- Run once in the Supabase SQL Editor after 13_stock_movements.sql.
--
-- Which orders can ship? Each order took its units off stock at checkout, but
-- those units only leave the shop when it ships. So for each product:
--
--     units on the shelf = stock + units in orders that haven't shipped
--
-- Those units go to unshipped orders OLDEST FIRST (line by line). An order is
-- READY when it is 'processing' (paid, or cash on delivery) and every line is
-- covered. 'pending_payment' orders keep their share but are never ready.
-- Example: 40 in stock, an order of 45 -> stock -5; after restocking 10,
-- stock is 5, so 5 + 45 = 50 units are on the shelf and the order is ready.
--
-- Status changes go through admin_set_order_status, which allows only:
--   Awaiting payment -> Processing (marked paid), Cancelled
--   Processing       -> Shipped (only when ready), Cancelled
--   Shipped          -> Delivered, Cancelled (parcel came back)
--   Cancelled        -> Processing (un-cancel)
--   Delivered        -> nothing (problems go through return requests)
-- Stock moves through the trigger from 11; every change is kept in order_events.
begin;

alter table public.orders add column if not exists updated_at timestamptz;
update public.orders set updated_at = created_at where updated_at is null;
alter table public.orders alter column updated_at set default now();
alter table public.orders alter column updated_at set not null;

create table if not exists public.order_events (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders (id) on delete cascade,
  from_status text not null,
  to_status   text not null,
  note        text,
  actor       uuid,
  created_at  timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);

alter table public.order_events enable row level security;
revoke all on public.order_events from anon, authenticated;
grant select on public.order_events to authenticated;
drop policy if exists "Admins can view order history" on public.order_events;
create policy "Admins can view order history"
  on public.order_events for select to authenticated using ((select public.is_admin()));

-- Every unshipped order line, and how many of its units are still short
create or replace function public.order_line_shortages()
returns table (order_item_id bigint, order_id uuid, product_id text, quantity integer, short integer)
language sql
stable
security definer
set search_path = ''
as $$
  with unshipped as (
    select oi.id, oi.order_id, oi.product_id, oi.quantity, o.created_at
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where o.status in ('pending_payment', 'processing')
  ),
  shelf as (
    select u.product_id, greatest(p.stock + sum(u.quantity), 0) as on_shelf
    from unshipped u
    join public.products p on p.id = u.product_id
    group by u.product_id, p.stock
  ),
  queued as (
    select u.*, s.on_shelf,
           sum(u.quantity) over (
             partition by u.product_id
             order by u.created_at, u.id
             rows between unbounded preceding and current row
           ) as needed_so_far
    from unshipped u
    join shelf s on s.product_id = u.product_id
  )
  select id, order_id, product_id, quantity,
         least(quantity, greatest(0, needed_so_far - on_shelf))::integer as short
  from queued;
$$;
revoke execute on function public.order_line_shortages() from public, anon, authenticated;

-- For the Orders list: each unshipped order, ready or not
create or replace function public.admin_order_readiness()
returns table (order_id uuid, status text, ready boolean, units_short integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
    select o.id, o.status,
           (o.status = 'processing' and coalesce(sum(s.short), 0) = 0),
           coalesce(sum(s.short), 0)::integer
    from public.orders o
    left join public.order_line_shortages() s on s.order_id = o.id
    where o.status in ('pending_payment', 'processing')
    group by o.id, o.status;
end;
$$;
revoke execute on function public.admin_order_readiness() from public, anon;
grant execute on function public.admin_order_readiness() to authenticated;

-- For one order's page: how many units of each line are still short
create or replace function public.admin_order_lines(p_order_id uuid)
returns table (order_item_id bigint, short integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
    select s.order_item_id, s.short
    from public.order_line_shortages() s
    where s.order_id = p_order_id;
end;
$$;
revoke execute on function public.admin_order_lines(uuid) from public, anon;
grant execute on function public.admin_order_lines(uuid) to authenticated;

-- For the Products list: per product with unshipped orders, how many units
-- those orders hold, how many are owed, and how many orders are waiting
create or replace function public.admin_product_stock()
returns table (product_id text, unshipped_units integer, owed integer, orders_waiting integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
    select s.product_id,
           sum(s.quantity)::integer,
           sum(s.short)::integer,
           (count(distinct s.order_id) filter (where s.short > 0))::integer
    from public.order_line_shortages() s
    group by s.product_id;
end;
$$;
revoke execute on function public.admin_product_stock() from public, anon;
grant execute on function public.admin_product_stock() to authenticated;

create or replace function public.order_status_label(p_status text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case p_status
    when 'pending_payment' then 'Awaiting payment'
    when 'processing' then 'Processing'
    when 'shipped' then 'Shipped'
    when 'delivered' then 'Delivered'
    when 'cancelled' then 'Cancelled'
    else p_status
  end;
$$;

-- Move an order along. Returns the updated order.
create or replace function public.admin_set_order_status(p_order_id uuid, p_status text, p_note text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order   public.orders;
  v_from    text;
  v_allowed text[];
  v_short   text;
  v_note    text := nullif(left(trim(coalesce(p_note, '')), 300), '');
begin
  perform public.require_admin();

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;
  v_from := v_order.status;

  v_allowed := case v_from
    when 'pending_payment' then array['processing', 'cancelled']
    when 'processing'      then array['shipped', 'cancelled']
    when 'shipped'         then array['delivered', 'cancelled']
    when 'cancelled'       then array['processing']
    else array[]::text[]
  end;
  if p_status is null or not (p_status = any (v_allowed)) then
    raise exception 'An order that is % can''t be changed to %',
      lower(public.order_status_label(v_from)), lower(public.order_status_label(coalesce(p_status, '?')));
  end if;

  if p_status = 'shipped' then
    select string_agg(s.short || ' × ' || oi.title, ', ' order by oi.id) into v_short
    from public.order_line_shortages() s
    join public.order_items oi on oi.id = s.order_item_id
    where s.order_id = p_order_id and s.short > 0;
    if v_short is not null then
      raise exception '% can''t ship yet. Still waiting for stock: %', v_order.order_number, v_short;
    end if;
  end if;

  -- The trigger from 11 moves the stock; this note goes into its history
  perform public.set_stock_context(null, null, v_note);
  update public.orders
  set status = p_status, updated_at = now()
  where id = p_order_id
  returning * into v_order;
  perform public.set_stock_context(null, null, null);

  insert into public.order_events (order_id, from_status, to_status, note, actor)
  values (p_order_id, v_from, p_status, v_note, auth.uid());

  return v_order;
end;
$$;
revoke execute on function public.admin_set_order_status(uuid, text, text) from public, anon;
grant execute on function public.admin_set_order_status(uuid, text, text) to authenticated;

-- Everything the admin Overview shows, in one request so the numbers agree.
-- "Today" is the day in Nairobi, not UTC.
create or replace function public.admin_dashboard(p_low_stock integer default 5)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today  date := (now() at time zone 'Africa/Nairobi')::date;
  v_result jsonb;
begin
  perform public.require_admin();

  with shortages as (
    select * from public.order_line_shortages()
  ),
  unshipped as (
    select o.id, o.order_number, o.status, o.recipient_name, o.total, o.created_at,
           coalesce(sum(s.short), 0)::integer as units_short
    from public.orders o
    left join shortages s on s.order_id = o.id
    where o.status in ('pending_payment', 'processing')
    group by o.id
  ),
  owed as (
    select s.product_id, sum(s.short)::integer as owed, count(distinct s.order_id)::integer as orders_waiting
    from shortages s
    where s.short > 0
    group by s.product_id
  ),
  watch as (
    select p.id, p.title, p.stock, p.allow_backorder
    from public.products p
    where p.is_active
      and ((p.stock between 1 and p_low_stock)
           -- Sold out and can't be backordered (only products that have sold,
           -- so never-stocked sample listings don't fill the list)
           or (p.stock <= 0 and not p.allow_backorder and p.sold > 0))
  ),
  today as (
    select count(*)::integer as orders, coalesce(sum(o.total), 0)::integer as ordered_value
    from public.orders o
    where (o.created_at at time zone 'Africa/Nairobi')::date = v_today and o.status <> 'cancelled'
  )
  select jsonb_build_object(
    'ready_to_ship',     (select count(*) from unshipped where status = 'processing' and units_short = 0),
    'waiting_for_stock', (select count(*) from unshipped where status = 'processing' and units_short > 0),
    'awaiting_payment',  (select count(*) from unshipped where status = 'pending_payment'),
    'restock_needed_count', (select count(*) from owed),
    'restock_needed', coalesce((
      select jsonb_agg(jsonb_build_object('product_id', w.product_id, 'title', p.title, 'owed', w.owed, 'orders_waiting', w.orders_waiting)
                       order by w.owed desc, p.title)
      from (select * from owed order by owed desc limit 20) w
      join public.products p on p.id = w.product_id
    ), '[]'::jsonb),
    'return_requests', (select count(*) from public.return_requests where status = 'requested'),
    'low_stock_count', (select count(*) from watch),
    'low_stock', coalesce((
      select jsonb_agg(jsonb_build_object('product_id', w.id, 'title', w.title, 'stock', w.stock) order by w.stock, w.title)
      from (select * from watch order by stock, title limit 20) w
    ), '[]'::jsonb),
    'today', (select jsonb_build_object('orders', orders, 'ordered_value', ordered_value) from today),
    'oldest', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', u.id,
               'order_number', u.order_number,
               'customer', split_part(trim(u.recipient_name), ' ', 1),
               'total', u.total,
               'created_at', u.created_at,
               'state', case when u.status = 'pending_payment' then 'awaiting_payment'
                             when u.units_short > 0 then 'waiting_for_stock'
                             else 'ready' end
             ) order by u.created_at)
      from (select * from unshipped order by created_at limit 5) u
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
revoke execute on function public.admin_dashboard(integer) from public, anon;
grant execute on function public.admin_dashboard(integer) to authenticated;

commit;

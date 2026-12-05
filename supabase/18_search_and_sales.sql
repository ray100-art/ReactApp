-- Finding orders by phone number, and the sales report.
-- Run once in the Supabase SQL Editor after 17_product_editor.sql.
--
-- What it adds:
--   * orders.phone_key: the last 9 digits of the order's phone number, kept
--     up to date by the database. Customers type their number in many ways
--     (0712 345 678, +254712345678, 254-712-345678); all of them have the
--     same phone_key, 712345678, so a search finds the order however the
--     number was typed.
--   * admin_sales_report(period): ordered value and orders per day (or per
--     week), totals compared with the period before, and the best sellers.
--
-- What counts as a sale: every order that isn't cancelled, valued at its
-- total (delivery included), on the day it was placed, Nairobi time. That's
-- the same rule as "Today" on the Overview. It's ordered value, not money
-- received: payments aren't connected yet, and refunds aren't taken off.
begin;

-- ---------------------------------------------------------------------------
-- Phone search
-- ---------------------------------------------------------------------------

alter table public.orders
  add column if not exists phone_key text
  generated always as (right(regexp_replace(phone, '[^0-9]', '', 'g'), 9)) stored;

-- The sales report reads orders by date
create index if not exists orders_created_idx on public.orders (created_at);

-- ---------------------------------------------------------------------------
-- Sales report
-- ---------------------------------------------------------------------------

-- p_period: '7d' (last 7 days, per day), '30d' (last 30 days, per day) or
-- '12w' (the last 12 weeks, Monday to Sunday, per week; this week so far).
-- Every day or week is listed, also those without orders.
create or replace function public.admin_sales_report(p_period text default '7d')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today     date := (now() at time zone 'Africa/Nairobi')::date;
  v_from      date;
  v_step      interval;
  v_days      integer;
  v_prev_from date;
  v_result    jsonb;
begin
  perform public.require_admin();

  case p_period
    when '7d'  then v_from := v_today - 6;  v_step := interval '1 day';
    when '30d' then v_from := v_today - 29; v_step := interval '1 day';
    when '12w' then v_from := date_trunc('week', v_today)::date - 77; v_step := interval '7 days';
    else raise exception 'Choose a period: 7d, 30d or 12w';
  end case;
  -- "The period before" is just as many days, straight before this one
  v_days := v_today - v_from + 1;
  v_prev_from := v_from - v_days;

  with placed as (
    -- Every order from the start of the period before, with its Nairobi day
    select o.id, o.status, o.total, (o.created_at at time zone 'Africa/Nairobi')::date as day
    from public.orders o
    where o.created_at >= (v_prev_from::timestamp at time zone 'Africa/Nairobi')
  ),
  sales as (
    select * from placed where status <> 'cancelled'
  ),
  buckets as (
    select b::date as start, least((b + v_step)::date - 1, v_today) as finish
    from generate_series(v_from::timestamp, v_today::timestamp, v_step) as b
  ),
  per_bucket as (
    select bk.start, bk.finish,
           count(s.id)::integer as orders,
           coalesce(sum(s.total), 0)::bigint as value
    from buckets bk
    left join sales s on s.day between bk.start and bk.finish
    group by bk.start, bk.finish
  ),
  lines as (
    -- What was in this period's orders
    select oi.product_id, oi.title, oi.quantity, oi.price, oi.order_id
    from public.order_items oi
    join sales s on s.id = oi.order_id
    where s.day >= v_from
  ),
  best as (
    select l.product_id,
           coalesce(max(p.title), max(l.title)) as title,
           sum(l.quantity)::integer as units,
           sum(l.quantity * l.price)::bigint as value,
           count(distinct l.order_id)::integer as orders
    from lines l
    left join public.products p on p.id = l.product_id
    group by l.product_id
    order by units desc, value desc, title
    limit 10
  )
  select jsonb_build_object(
    'period', p_period,
    'from', v_from,
    'to', v_today,
    'step', case when v_step = interval '1 day' then 'day' else 'week' end,
    'buckets', (
      select jsonb_agg(jsonb_build_object('start', start, 'finish', finish, 'orders', orders, 'value', value) order by start)
      from per_bucket
    ),
    'totals', (
      select jsonb_build_object(
        'orders', count(*),
        'value', coalesce(sum(total), 0),
        'units', (select coalesce(sum(quantity), 0) from lines)
      )
      from sales where day >= v_from
    ),
    'previous', (
      select jsonb_build_object('from', v_prev_from, 'to', v_from - 1, 'orders', count(*), 'value', coalesce(sum(total), 0))
      from sales where day < v_from
    ),
    'cancelled', (
      select jsonb_build_object('orders', count(*), 'value', coalesce(sum(total), 0))
      from placed where status = 'cancelled' and day >= v_from
    ),
    'best_sellers', coalesce((
      select jsonb_agg(jsonb_build_object(
               'product_id', product_id, 'title', title, 'units', units, 'value', value, 'orders', orders
             ) order by units desc, value desc, title)
      from best
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
revoke execute on function public.admin_sales_report(text) from public, anon;
grant execute on function public.admin_sales_report(text) to authenticated;

commit;

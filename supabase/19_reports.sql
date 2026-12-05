-- More in the Reports screen: orders by status, best sellers by value, and
-- what customers are still owed of each best seller.
-- Run once in the Supabase SQL Editor after 18_search_and_sales.sql.
--
-- admin_sales_report(period) keeps everything file 18 gave it, worked out the
-- same way, and adds:
--   * statuses: the orders placed in the period, by where they stand now
--     (awaiting payment, processing, shipped, delivered, cancelled). Unlike
--     the sales figures, this counts cancelled orders too, so it adds up to
--     every order placed.
--   * best_by_value: the 10 products with the highest ordered value. It's a
--     list of its own, not best_sellers re-sorted: the product with the most
--     value can be outside the top 10 by pieces.
--   * owed (in both best-seller lists): units of that product customers are
--     waiting for right now, in any unshipped order. Same number as "Owed" on
--     the Products screen.
begin;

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
  owed as (
    -- Units each product still owes customers, in any unshipped order
    select sh.product_id, sum(sh.short)::integer as units
    from public.order_line_shortages() sh
    group by sh.product_id
  ),
  products_sold as (
    select l.product_id,
           coalesce(max(p.title), max(l.title)) as title,
           sum(l.quantity)::integer as units,
           sum(l.quantity * l.price)::bigint as value,
           count(distinct l.order_id)::integer as orders
    from lines l
    left join public.products p on p.id = l.product_id
    group by l.product_id
  ),
  ranked as (
    select ps.*, coalesce(ow.units, 0) as owed,
           row_number() over (order by ps.units desc, ps.value desc, ps.title) as by_units,
           row_number() over (order by ps.value desc, ps.units desc, ps.title) as by_value
    from products_sold ps
    left join owed ow on ow.product_id = ps.product_id
  ),
  statuses as (
    -- Every status, in the order orders move through them, also those with none
    select st.status, st.position,
           count(pl.id)::integer as orders,
           coalesce(sum(pl.total), 0)::bigint as value
    from unnest(array['pending_payment', 'processing', 'shipped', 'delivered', 'cancelled'])
         with ordinality as st(status, position)
    left join placed pl on pl.status = st.status and pl.day >= v_from
    group by st.status, st.position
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
    'statuses', (
      select jsonb_agg(jsonb_build_object('status', status, 'orders', orders, 'value', value) order by position)
      from statuses
    ),
    'best_sellers', coalesce((
      select jsonb_agg(jsonb_build_object(
               'product_id', product_id, 'title', title, 'units', units, 'value', value, 'orders', orders, 'owed', owed
             ) order by by_units)
      from ranked where by_units <= 10
    ), '[]'::jsonb),
    'best_by_value', coalesce((
      select jsonb_agg(jsonb_build_object(
               'product_id', product_id, 'title', title, 'units', units, 'value', value, 'orders', orders, 'owed', owed
             ) order by by_value)
      from ranked where by_value <= 10
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;
revoke execute on function public.admin_sales_report(text) from public, anon;
grant execute on function public.admin_sales_report(text) to authenticated;

commit;

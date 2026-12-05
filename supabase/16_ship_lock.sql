-- Makes "Mark as shipped" safe when two admins work at the same time.
-- Run once in the Supabase SQL Editor after 15_returns_admin.sql.
--
-- Before: shipping locked the order, then checked that every unit was on the
-- shelf. It didn't lock the products, so a stock count saved at the same
-- moment could lower the stock after the check, and the order still shipped.
--
-- Now: shipping also locks every product in the order before checking. Anything
-- else that changes those products' stock (a restock, a stock count, a new
-- order, cancelling or restoring an order, a returned item) waits until the
-- shipping is finished, and shipping waits for them. The check therefore
-- always sees the latest stock.
--
-- The products are locked in id order, so two admins shipping orders that share
-- products can't block each other forever. Everything else about the function
-- is the same as in 14_order_admin.sql.
begin;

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
    -- Hold this order's products until shipping is done (see the top of the file)
    perform 1
    from public.products p
    where p.id in (select oi.product_id from public.order_items oi where oi.order_id = p_order_id)
    order by p.id
    for update of p;

    -- This check runs after the lock, so it sees the newest stock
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

commit;

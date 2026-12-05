-- Give stock back when an order is cancelled.
-- Run once in the Supabase SQL Editor after 10_allow_backorders.sql.
--
-- Order status is changed by hand (Table Editor). Until now a cancelled order
-- kept its units: stock stayed low, or below zero as "owed" units nobody is
-- waiting for, and the product's "sold" count stayed high. With this trigger:
--
-- * Status changed TO 'cancelled'      -> the units go back on the shelf
-- * Status changed FROM 'cancelled'    -> the order is live again, units are taken again
-- * Order deleted before it shipped    -> the units go back on the shelf
-- * Order deleted after shipping/delivery, or already cancelled -> no change
--   (the goods have left the shop, or were already given back)
--
-- Cancelling a shipped order assumes the parcel comes back to the shop.
-- Returned goods from delivered orders go through return requests instead.
begin;

create or replace function public.restock_order_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id  uuid;
  v_direction integer;  -- +1 puts units back on the shelf, -1 takes them again
begin
  if tg_op = 'DELETE' then
    if old.status not in ('pending_payment', 'processing') then
      return old;
    end if;
    v_order_id := old.id;
    v_direction := 1;
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    v_order_id := new.id;
    v_direction := 1;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then
    v_order_id := new.id;
    v_direction := -1;
  else
    return new;
  end if;

  -- One update per product, even when the order has the same product in
  -- several lines (e.g. two colours)
  update public.products p
  set stock      = p.stock + v_direction * i.quantity,
      sold       = greatest(0, p.sold - v_direction * i.quantity),
      updated_at = now()
  from (
    select product_id, sum(quantity)::integer as quantity
    from public.order_items
    where order_id = v_order_id
    group by product_id
  ) i
  where p.id = i.product_id;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke execute on function public.restock_order_items() from public, anon, authenticated;

drop trigger if exists restock_on_status_change on public.orders;
create trigger restock_on_status_change
  after update of status on public.orders
  for each row
  when (old.status is distinct from new.status)
  execute function public.restock_order_items();

-- BEFORE delete: the order's items are removed by the cascade, so read them first
drop trigger if exists restock_on_delete on public.orders;
create trigger restock_on_delete
  before delete on public.orders
  for each row
  execute function public.restock_order_items();

commit;

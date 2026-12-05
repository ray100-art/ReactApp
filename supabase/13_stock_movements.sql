-- Stock history, and the admin actions that change stock and product details.
-- Run once in the Supabase SQL Editor after 12_admin_role.sql.
--
-- * public.stock_movements records EVERY change to products.stock: orders,
--   cancellations, restocks, stock counts, returns, and even edits typed into
--   the Table Editor (recorded as 'manual_edit'). Each row says by how much,
--   what the stock became, why, for which order, who, and when.
-- * How the reason gets there: a function that changes stock first calls
--   public.set_stock_context('restock', ...). A trigger on products reads it
--   when stock changes. With no reason set, the change was made by hand.
-- * place_order and the cancel/restock trigger from 11 are redefined only to
--   set their reason; what they do is unchanged.
-- * New admin actions:
--     admin_restock(product, units, note)            adds units (never overwrites)
--     admin_adjust_stock(product, counted, note)     after counting the shelf
--     admin_update_product(product, price, was price, on sale, backorders)
begin;

create table if not exists public.stock_movements (
  id          bigint generated always as identity primary key,
  product_id  text not null references public.products (id),
  change      integer not null,       -- +10 restocked, -2 ordered...
  stock_after integer not null,       -- products.stock right after this change
  reason      text not null check (reason in
                ('order', 'cancel', 'uncancel', 'order_deleted', 'restock', 'adjustment', 'return', 'manual_edit')),
  order_id    uuid,                   -- no link to orders: deleting an order keeps its history
  note        text,
  actor       uuid,                   -- who did it; empty for Table Editor edits
  created_at  timestamptz not null default now()
);
create index if not exists stock_movements_product_idx on public.stock_movements (product_id, created_at desc);

alter table public.stock_movements enable row level security;
revoke all on public.stock_movements from anon, authenticated;
grant select on public.stock_movements to authenticated;
drop policy if exists "Admins can view stock history" on public.stock_movements;
create policy "Admins can view stock history"
  on public.stock_movements for select to authenticated using ((select public.is_admin()));

-- Say why stock is about to change. Lasts until the end of the current
-- transaction; pass nulls to clear it again.
create or replace function public.set_stock_context(p_reason text, p_order_id uuid, p_note text)
returns void
language sql
security definer
set search_path = ''
as $$
  select set_config('sokoni.stock_reason', coalesce(p_reason, ''), true),
         set_config('sokoni.order_id', coalesce(p_order_id::text, ''), true),
         set_config('sokoni.note', coalesce(p_note, ''), true);
$$;
revoke execute on function public.set_stock_context(text, uuid, text) from public, anon, authenticated;

-- Writes one history row whenever products.stock changes
create or replace function public.log_stock_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.stock_movements (product_id, change, stock_after, reason, order_id, note, actor)
  values (
    new.id,
    new.stock - old.stock,
    new.stock,
    coalesce(nullif(current_setting('sokoni.stock_reason', true), ''), 'manual_edit'),
    nullif(current_setting('sokoni.order_id', true), '')::uuid,
    nullif(current_setting('sokoni.note', true), ''),
    auth.uid()
  );
  return new;
end;
$$;
revoke execute on function public.log_stock_change() from public, anon, authenticated;

drop trigger if exists log_stock_change on public.products;
create trigger log_stock_change
  after update of stock on public.products
  for each row
  when (old.stock is distinct from new.stock)
  execute function public.log_stock_change();

-- ---------------------------------------------------------------------------
-- place_order: as in 10_allow_backorders.sql, plus the 'order' reason
-- ---------------------------------------------------------------------------
create or replace function public.place_order(
  p_items            jsonb,   -- [{"product_id":"e1","quantity":2,"options":{"Colour":"Black"}}]
  p_delivery_option  text,    -- 'standard' or 'express'
  p_payment_method   text,    -- 'mpesa', 'card' or 'cash'
  p_recipient_name   text,
  p_phone            text,
  p_town             text,
  p_address_details  text
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id      uuid := auth.uid();
  v_order        public.orders;
  v_item         jsonb;
  v_product      public.products;
  v_quantity     integer;
  v_backordered  integer;
  v_subtotal     integer := 0;
  v_all_free     boolean := true;
  v_delivery_fee integer;
  v_recent       integer;
begin
  if v_user_id is null then
    raise exception 'Please sign in to place an order';
  end if;

  -- Rate limit: at most 10 orders per account per hour
  select count(*) into v_recent
  from public.orders
  where user_id = v_user_id and created_at > now() - interval '1 hour';
  if v_recent >= 10 then
    raise exception 'Too many orders in the last hour. Please try again later.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Too many different items in one order';
  end if;
  if p_delivery_option not in ('standard', 'express') then
    raise exception 'Unknown delivery option';
  end if;
  if p_payment_method not in ('mpesa', 'card', 'cash') then
    raise exception 'Unknown payment method';
  end if;
  if length(trim(coalesce(p_recipient_name, ''))) < 2
     or length(trim(coalesce(p_town, ''))) < 2
     or length(trim(coalesce(p_address_details, ''))) < 5
     or length(regexp_replace(coalesce(p_phone, ''), '[\s-]', '', 'g')) not between 10 and 13 then
    raise exception 'Please check the delivery details';
  end if;

  -- Create the order first (totals filled in at the end)
  -- Payments are not connected yet, so orders start as 'processing'.
  -- In the M-Pesa step, M-Pesa and card orders will start as 'pending_payment'.
  insert into public.orders (
    user_id, delivery_option, payment_method,
    recipient_name, phone, town, address_details,
    subtotal, delivery_fee, total
  ) values (
    v_user_id, p_delivery_option, p_payment_method,
    left(trim(p_recipient_name), 100), left(trim(p_phone), 20),
    left(trim(p_town), 100), left(trim(p_address_details), 300),
    0, 0, 0
  )
  returning * into v_order;

  -- Stock history: these changes are this order's
  perform public.set_stock_context('order', v_order.id, null);

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity is null or v_quantity < 1 or v_quantity > 99 then
      raise exception 'Invalid quantity';
    end if;

    -- Lock the product row while recording the sale
    select * into v_product
    from public.products
    where id = v_item ->> 'product_id' and is_active
    for update;

    if not found then
      raise exception 'An item in your cart is no longer available';
    end if;

    if not v_product.allow_backorder and v_product.stock < v_quantity then
      raise exception 'Only % left of "%"', greatest(v_product.stock, 0), v_product.title;
    end if;

    -- Units beyond what's on the shelf wait for the next restock
    v_backordered := v_quantity - least(v_quantity, greatest(v_product.stock, 0));

    update public.products
    set stock = stock - v_quantity, sold = sold + v_quantity, updated_at = now()
    where id = v_product.id;

    insert into public.order_items (order_id, product_id, title, price, quantity, backordered, options, image_path)
    values (
      v_order.id, v_product.id, v_product.title, v_product.price, v_quantity, v_backordered,
      coalesce(v_item -> 'options', '{}'::jsonb), v_product.image_path
    );

    v_subtotal := v_subtotal + v_product.price * v_quantity;
    v_all_free := v_all_free and v_product.free_shipping;
  end loop;

  perform public.set_stock_context(null, null, null);

  -- Same delivery rules as the app: express KSh 600; standard KSh 250,
  -- free when every item ships free or the order is KSh 2,000 or more
  v_delivery_fee := case
    when p_delivery_option = 'express' then 600
    when v_all_free or v_subtotal >= 2000 then 0
    else 250
  end;

  update public.orders
  set subtotal = v_subtotal, delivery_fee = v_delivery_fee, total = v_subtotal + v_delivery_fee
  where id = v_order.id
  returning * into v_order;

  return v_order;
end;
$$;

revoke execute on function public.place_order(jsonb, text, text, text, text, text, text) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- The cancel/restock trigger from 11, plus its reasons. The note (if an admin
-- action set one) is left as it is.
-- ---------------------------------------------------------------------------
create or replace function public.restock_order_items()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id  uuid;
  v_direction integer;  -- +1 puts units back on the shelf, -1 takes them again
  v_reason    text;
begin
  if tg_op = 'DELETE' then
    if old.status not in ('pending_payment', 'processing') then
      return old;
    end if;
    v_order_id := old.id;
    v_direction := 1;
    v_reason := 'order_deleted';
  elsif new.status = 'cancelled' and old.status <> 'cancelled' then
    v_order_id := new.id;
    v_direction := 1;
    v_reason := 'cancel';
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then
    v_order_id := new.id;
    v_direction := -1;
    v_reason := 'uncancel';
  else
    return new;
  end if;

  perform set_config('sokoni.stock_reason', v_reason, true);
  perform set_config('sokoni.order_id', v_order_id::text, true);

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

  perform set_config('sokoni.stock_reason', '', true);
  perform set_config('sokoni.order_id', '', true);

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
revoke execute on function public.restock_order_items() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin: restock, count stock, edit product
-- ---------------------------------------------------------------------------

-- Units in orders that haven't shipped yet. They're already taken off stock
-- (at checkout) but are still physically on the shelf or awaited.
create or replace function public.unshipped_units(p_product_id text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(oi.quantity), 0)::integer
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where oi.product_id = p_product_id and o.status in ('pending_payment', 'processing');
$$;
revoke execute on function public.unshipped_units(text) from public, anon, authenticated;

-- New stock arrived: ADD it. Owed units are paid back first automatically.
create or replace function public.admin_restock(p_product_id text, p_units integer, p_note text)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
begin
  perform public.require_admin();
  if p_units is null or p_units < 1 or p_units > 10000 then
    raise exception 'Enter between 1 and 10,000 units';
  end if;

  perform 1 from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found';
  end if;

  perform public.set_stock_context('restock', null, nullif(left(trim(coalesce(p_note, '')), 300), ''));
  update public.products
  set stock = stock + p_units, updated_at = now()
  where id = p_product_id
  returning * into v_product;
  perform public.set_stock_context(null, null, null);

  return v_product;
end;
$$;
revoke execute on function public.admin_restock(text, integer, text) from public, anon;
grant execute on function public.admin_restock(text, integer, text) to authenticated;

-- After counting the shelf (or finding damaged units): the admin enters how
-- many are PHYSICALLY there. Stock becomes that count minus the units already
-- promised to unshipped orders, so owed units stay correct.
create or replace function public.admin_adjust_stock(p_product_id text, p_counted integer, p_note text)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_note    text := left(trim(coalesce(p_note, '')), 300);
begin
  perform public.require_admin();
  if p_counted is null or p_counted < 0 or p_counted > 1000000 then
    raise exception 'Enter how many units are on the shelf (0 or more)';
  end if;
  if length(v_note) < 3 then
    raise exception 'Add a short note saying why the count changed (e.g. "2 damaged")';
  end if;

  -- Locking the product also holds back new orders for it (place_order locks it too)
  perform 1 from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found';
  end if;

  perform public.set_stock_context('adjustment', null, v_note);
  update public.products
  set stock = p_counted - public.unshipped_units(p_product_id), updated_at = now()
  where id = p_product_id
  returning * into v_product;
  perform public.set_stock_context(null, null, null);

  return v_product;
end;
$$;
revoke execute on function public.admin_adjust_stock(text, integer, text) from public, anon;
grant execute on function public.admin_adjust_stock(text, integer, text) to authenticated;

-- Price, "was" price, on sale or not, backorders on or off.
-- Existing orders keep the price they were placed at.
create or replace function public.admin_update_product(
  p_product_id      text,
  p_price           integer,
  p_original_price  integer,
  p_is_active       boolean,
  p_allow_backorder boolean
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
begin
  perform public.require_admin();
  if p_price is null or p_price < 0 or p_price > 10000000 then
    raise exception 'Enter a price between KSh 0 and KSh 10,000,000';
  end if;
  if p_original_price is not null and p_original_price <= p_price then
    raise exception 'The "was" price must be higher than the price, or left empty';
  end if;
  if p_is_active is null or p_allow_backorder is null then
    raise exception 'Choose whether the product is on sale and allows backorders';
  end if;

  update public.products
  set price = p_price,
      original_price = p_original_price,
      is_active = p_is_active,
      allow_backorder = p_allow_backorder,
      updated_at = now()
  where id = p_product_id
  returning * into v_product;
  if not found then
    raise exception 'Product not found';
  end if;

  return v_product;
end;
$$;
revoke execute on function public.admin_update_product(text, integer, integer, boolean, boolean) from public, anon;
grant execute on function public.admin_update_product(text, integer, integer, boolean, boolean) to authenticated;

commit;

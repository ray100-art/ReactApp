-- Allow orders beyond available stock (backorders).
-- Run once in the Supabase SQL Editor after the existing migrations
-- (01-09, including the sample listings in 03 and 05).
--
-- * products.allow_backorder: true for real products. The sample listings
--   (collection-*, burst-*) are set to false, so they stay unorderable until
--   a seller confirms the item, price and stock.
-- * Stock may go below zero: -3 means 3 units are owed to customers. Restock
--   by ADDING (stock = stock + 10), so the owed units are paid back first.
-- * order_items.backordered: how many units of that line wait for stock.
begin;

alter table public.products
  add column if not exists allow_backorder boolean not null default true;

update public.products
set allow_backorder = false
where id like 'collection-%' or id like 'burst-%';

alter table public.products drop constraint if exists products_stock_check;

alter table public.order_items
  add column if not exists backordered integer not null default 0;
alter table public.order_items drop constraint if exists order_items_backordered_check;
alter table public.order_items
  add constraint order_items_backordered_check check (backordered between 0 and quantity);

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

commit;

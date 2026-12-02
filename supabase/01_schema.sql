-- =====================================================================
-- Sokoni database: tables, security rules, order placing, photo storage
-- Paste ALL of this into Supabase > SQL Editor > New query, then Run.
-- Safe to read top to bottom: every section says what it does.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. CATEGORIES AND PRODUCTS (what the shop sells)
-- ---------------------------------------------------------------------

create table public.categories (
  id          text primary key,                 -- e.g. 'phones'
  name        text not null,                    -- e.g. 'Phones'
  image_path  text,                             -- photo file in the product-images bucket
  sort_order  integer not null default 0        -- order shown in the app
);

create table public.products (
  id             text primary key default ('prd_' || replace(gen_random_uuid()::text, '-', '')),
  category_id    text not null references public.categories (id),
  title          text not null check (length(title) between 3 and 140),
  description    text not null default '',
  price          integer not null check (price > 0),             -- whole Kenyan shillings
  original_price integer check (original_price is null or original_price > price), -- "was" price
  rating         numeric(2, 1) not null default 0 check (rating between 0 and 5),
  review_count   integer not null default 0 check (review_count >= 0),
  sold           integer not null default 0 check (sold >= 0),
  stock          integer not null default 0 check (stock >= 0),
  options        jsonb not null default '[]'::jsonb,              -- e.g. [{"name":"Colour","values":["Black","White"]}]
  free_shipping  boolean not null default false,
  is_flash_deal  boolean not null default false,
  is_active      boolean not null default true,                   -- false = hidden from the shop
  image_path     text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- Indexes make the common lookups fast (a category's products, today's deals)
create index products_category_idx on public.products (category_id) where is_active;
create index products_flash_deal_idx on public.products (is_flash_deal) where is_active;


-- ---------------------------------------------------------------------
-- 2. PROFILES (extra details for each account; Supabase Auth keeps the
--    email and password in its own protected auth.users table)
-- ---------------------------------------------------------------------

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null default '' check (length(full_name) <= 100),
  phone      text check (phone is null or length(phone) <= 20),
  created_at timestamptz not null default now()
);

-- Every new account automatically gets a profile, using the name typed at sign-up
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 100));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------
-- 3. ORDERS AND ORDER ITEMS
-- ---------------------------------------------------------------------

create sequence public.order_number_seq start 10001;

create table public.orders (
  id               uuid primary key default gen_random_uuid(),
  order_number     text not null unique default ('SK-' || nextval('public.order_number_seq')),
  user_id          uuid not null references auth.users (id) on delete cascade,
  status           text not null default 'processing'
                   check (status in ('pending_payment', 'processing', 'shipped', 'delivered', 'cancelled')),
  delivery_option  text not null check (delivery_option in ('standard', 'express')),
  payment_method   text not null check (payment_method in ('mpesa', 'card', 'cash')),
  recipient_name   text not null,
  phone            text not null,
  town             text not null,
  address_details  text not null,
  subtotal         integer not null check (subtotal >= 0),
  delivery_fee     integer not null check (delivery_fee >= 0),
  total            integer not null check (total >= 0),
  created_at       timestamptz not null default now()
);
create index orders_user_idx on public.orders (user_id, created_at desc);

create table public.order_items (
  id          bigint generated always as identity primary key,
  order_id    uuid not null references public.orders (id) on delete cascade,
  product_id  text not null references public.products (id),
  title       text not null,                          -- copied at order time, so old orders
  price       integer not null check (price >= 0),    -- keep the price that was paid
  quantity    integer not null check (quantity between 1 and 99),
  options     jsonb not null default '{}'::jsonb,     -- e.g. {"Colour":"Black","Size":"42"}
  image_path  text
);
create index order_items_order_idx on public.order_items (order_id);


-- ---------------------------------------------------------------------
-- 4. SECURITY RULES (Row Level Security)
--    With RLS on, NOTHING is allowed unless a rule below allows it.
-- ---------------------------------------------------------------------

alter table public.categories  enable row level security;
alter table public.products    enable row level security;
alter table public.profiles    enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;

-- Anyone (even signed out) can browse the shop
create policy "Anyone can view categories"
  on public.categories for select to anon, authenticated using (true);

create policy "Anyone can view products on sale"
  on public.products for select to anon, authenticated using (is_active);

-- People can only see and edit their OWN profile
create policy "Users can view their own profile"
  on public.profiles for select to authenticated using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- People can only see their OWN orders. There is deliberately no insert rule:
-- orders can only be created through place_order() below.
create policy "Users can view their own orders"
  on public.orders for select to authenticated using ((select auth.uid()) = user_id);

create policy "Users can view items in their own orders"
  on public.order_items for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and o.user_id = (select auth.uid())
  ));

-- Table permissions: start from nothing, then allow exactly what the app needs
revoke all on public.categories, public.products, public.profiles, public.orders, public.order_items
  from anon, authenticated;

grant select on public.categories, public.products to anon, authenticated;
grant select on public.profiles, public.orders, public.order_items to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;  -- only these two columns


-- ---------------------------------------------------------------------
-- 5. PLACING AN ORDER (the only way orders are created)
--    The app sends product ids + quantities. The DATABASE looks up the real
--    prices, checks stock, works out delivery and totals, and saves it all
--    in one go. If anything fails, nothing is saved.
-- ---------------------------------------------------------------------

create function public.place_order(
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

    -- "for update" locks the product row so two shoppers can't buy the last one twice
    select * into v_product
    from public.products
    where id = v_item ->> 'product_id' and is_active
    for update;

    if not found then
      raise exception 'An item in your cart is no longer available';
    end if;
    if v_product.stock < v_quantity then
      raise exception 'Only % left of "%"', v_product.stock, v_product.title;
    end if;

    update public.products
    set stock = stock - v_quantity, sold = sold + v_quantity, updated_at = now()
    where id = v_product.id;

    insert into public.order_items (order_id, product_id, title, price, quantity, options, image_path)
    values (
      v_order.id, v_product.id, v_product.title, v_product.price, v_quantity,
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

-- Only signed-in users may call place_order; nobody may call the sign-up helper directly
revoke execute on function public.place_order(jsonb, text, text, text, text, text, text) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;


-- ---------------------------------------------------------------------
-- 6. PHOTO STORAGE
--    A public "bucket" for product photos: anyone can view them (the shop
--    is public), only you (from the dashboard) can upload, max 5 MB,
--    images only. Supabase's CDN caches them close to shoppers.
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

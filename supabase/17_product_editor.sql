-- Adding products and editing their details from the admin screens.
-- Run once in the Supabase SQL Editor after 16_ship_lock.sql.
--
-- What it adds:
--   * Admins may upload product photos into the "product-images" bucket, but
--     only as new files under uploads/ (never replacing an existing photo).
--   * admin_create_product(...)          adds a product. Its opening stock is
--     written to the stock history as a restock, like any other delivery.
--   * admin_update_product_details(...)  name, category, description, options,
--     photo, free delivery and flash deal. Price, "was" price, on sale and
--     backorders keep their own function (admin_update_product, file 13).
--
-- Two admins editing the same product: the app sends the details as it last
-- loaded them. If they no longer match what's saved, someone else changed
-- them in the meantime, and the edit is refused instead of quietly undoing
-- the other person's work. (Stock changes don't count: restocking while
-- someone fixes a typo in the name is fine.)
--
-- There's deliberately no "delete product": orders and the stock history
-- point at products. Switch a product off sale to hide it from the shop.
begin;

-- ---------------------------------------------------------------------------
-- Photo uploads
-- ---------------------------------------------------------------------------

-- New uploads only, named uploads/<random letters>.jpg (or .png / .webp).
-- The app makes the random name, so two photos never share a file.
create or replace function public.is_upload_photo_path(p_path text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_path ~ '^uploads/[a-z0-9-]{8,64}\.(jpg|png|webp)$', false);
$$;
grant execute on function public.is_upload_photo_path(text) to authenticated;

drop policy if exists "Admins can upload product photos" on storage.objects;
create policy "Admins can upload product photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'product-images'
    and (select public.is_admin())
    and public.is_upload_photo_path(name)
  );

-- ---------------------------------------------------------------------------
-- Checks shared by adding and editing
-- ---------------------------------------------------------------------------

-- Name, category and description: raises a readable error if one is wrong
create or replace function public.check_product_details(p_category_id text, p_title text, p_description text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_title is null or length(trim(p_title)) < 3 or length(trim(p_title)) > 140 then
    raise exception 'The name must be between 3 and 140 characters';
  end if;
  if p_category_id is null or not exists (select 1 from public.categories where id = p_category_id) then
    raise exception 'Choose a category';
  end if;
  if length(coalesce(p_description, '')) > 4000 then
    raise exception 'The description can be at most 4,000 characters';
  end if;
end;
$$;
revoke execute on function public.check_product_details(text, text, text) from public, anon, authenticated;

-- Options customers choose from, e.g. [{"name":"Colour","values":["Black","White"]}].
-- Up to 3 options, each with 1 to 20 different values. Spaces trimmed,
-- empty values dropped. Returns the cleaned list.
create or replace function public.clean_product_options(p_options jsonb)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_option jsonb;
  v_name   text;
  v_values jsonb;
  v_value  text;
  v_names  text[] := array[]::text[];
  v_result jsonb := '[]'::jsonb;
begin
  if p_options is null or p_options = 'null'::jsonb then
    return '[]'::jsonb;
  end if;
  if jsonb_typeof(p_options) <> 'array' then
    raise exception 'Options must be a list';
  end if;
  if jsonb_array_length(p_options) > 3 then
    raise exception 'A product can have at most 3 options';
  end if;

  for v_option in select * from jsonb_array_elements(p_options) loop
    v_name := trim(coalesce(v_option ->> 'name', ''));
    if length(v_name) < 1 or length(v_name) > 30 then
      raise exception 'Each option needs a name of up to 30 characters, e.g. Colour';
    end if;
    if lower(v_name) = any (v_names) then
      raise exception 'Two options are both called "%"', v_name;
    end if;
    v_names := v_names || lower(v_name);

    if jsonb_typeof(v_option -> 'values') <> 'array' then
      raise exception 'Give the choices for "%"', v_name;
    end if;
    v_values := '[]'::jsonb;
    for v_value in select trim(x) from jsonb_array_elements_text(v_option -> 'values') as x loop
      continue when v_value = '';
      if length(v_value) > 30 then
        raise exception 'Choices can be at most 30 characters ("%")', left(v_value, 30);
      end if;
      continue when v_values @> jsonb_build_array(v_value); -- the same choice twice
      v_values := v_values || jsonb_build_array(v_value);
    end loop;
    if jsonb_array_length(v_values) < 1 or jsonb_array_length(v_values) > 20 then
      raise exception '"%" needs between 1 and 20 choices', v_name;
    end if;

    v_result := v_result || jsonb_build_array(jsonb_build_object('name', v_name, 'values', v_values));
  end loop;
  return v_result;
end;
$$;
revoke execute on function public.clean_product_options(jsonb) from public, anon, authenticated;

-- The details an edit may change, as one value, to compare "as loaded" with "as saved"
create or replace function public.product_details_json(p public.products)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'category_id', p.category_id,
    'title', p.title,
    'description', p.description,
    'options', p.options,
    'image_path', p.image_path,
    'free_shipping', p.free_shipping,
    'is_flash_deal', p.is_flash_deal
  );
$$;
revoke execute on function public.product_details_json(public.products) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Adding a product
-- ---------------------------------------------------------------------------

create or replace function public.admin_create_product(
  p_category_id     text,
  p_title           text,
  p_description     text,
  p_options         jsonb,
  p_image_path      text,     -- an uploads/... photo, or null for none yet
  p_price           integer,
  p_original_price  integer,  -- the "was" price, or null
  p_opening_stock   integer,  -- units on the shelf right now
  p_is_active       boolean,  -- on sale straight away?
  p_allow_backorder boolean,
  p_free_shipping   boolean,
  p_is_flash_deal   boolean
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_options jsonb;
begin
  perform public.require_admin();
  perform public.check_product_details(p_category_id, p_title, p_description);
  v_options := public.clean_product_options(p_options);

  if p_image_path is not null and not public.is_upload_photo_path(p_image_path) then
    raise exception 'That photo can''t be used. Choose it again.';
  end if;
  if p_price is null or p_price < 1 or p_price > 10000000 then
    raise exception 'Enter a price between KSh 1 and KSh 10,000,000';
  end if;
  if p_original_price is not null and p_original_price <= p_price then
    raise exception 'The "was" price must be higher than the price, or left empty';
  end if;
  if p_opening_stock is null or p_opening_stock < 0 or p_opening_stock > 10000 then
    raise exception 'Opening stock must be between 0 and 10,000';
  end if;
  if p_is_active is null or p_allow_backorder is null or p_free_shipping is null or p_is_flash_deal is null then
    raise exception 'Choose every yes/no setting';
  end if;

  -- Starts at 0; the opening stock is added below so it shows in the history
  insert into public.products (
    category_id, title, description, options, image_path, price, original_price,
    stock, is_active, allow_backorder, free_shipping, is_flash_deal
  ) values (
    p_category_id, trim(p_title), trim(coalesce(p_description, '')), v_options, p_image_path, p_price, p_original_price,
    0, p_is_active, p_allow_backorder, p_free_shipping, p_is_flash_deal
  )
  returning * into v_product;

  if p_opening_stock > 0 then
    perform public.set_stock_context('restock', null, 'Opening stock');
    update public.products set stock = p_opening_stock where id = v_product.id
    returning * into v_product;
    perform public.set_stock_context(null, null, null);
  end if;

  return v_product;
end;
$$;
revoke execute on function public.admin_create_product(text, text, text, jsonb, text, integer, integer, integer, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.admin_create_product(text, text, text, jsonb, text, integer, integer, integer, boolean, boolean, boolean, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Editing a product's details
-- ---------------------------------------------------------------------------

create or replace function public.admin_update_product_details(
  p_product_id    text,
  p_expected      jsonb,    -- the details as the app loaded them (see product_details_json)
  p_category_id   text,
  p_title         text,
  p_description   text,
  p_options       jsonb,
  p_image_path    text,     -- unchanged, a new uploads/... photo, or null to remove it
  p_free_shipping boolean,
  p_is_flash_deal boolean
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_options jsonb;
begin
  perform public.require_admin();

  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'Product not found';
  end if;
  if p_expected is null or public.product_details_json(v_product) <> p_expected then
    raise exception 'Someone else changed this product while you were editing. Your changes weren''t saved.';
  end if;

  perform public.check_product_details(p_category_id, p_title, p_description);
  v_options := public.clean_product_options(p_options);
  if p_image_path is not null and p_image_path is distinct from v_product.image_path
     and not public.is_upload_photo_path(p_image_path) then
    raise exception 'That photo can''t be used. Choose it again.';
  end if;
  if p_free_shipping is null or p_is_flash_deal is null then
    raise exception 'Choose every yes/no setting';
  end if;

  update public.products
  set category_id = p_category_id,
      title = trim(p_title),
      description = trim(coalesce(p_description, '')),
      options = v_options,
      image_path = p_image_path,
      free_shipping = p_free_shipping,
      is_flash_deal = p_is_flash_deal,
      updated_at = now()
  where id = p_product_id
  returning * into v_product;

  return v_product;
end;
$$;
revoke execute on function public.admin_update_product_details(text, jsonb, text, text, text, jsonb, text, boolean, boolean) from public, anon;
grant execute on function public.admin_update_product_details(text, jsonb, text, text, text, jsonb, text, boolean, boolean) to authenticated;

commit;

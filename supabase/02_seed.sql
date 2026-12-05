-- =====================================================================
-- Sokoni sample data: categories and products (generated from src/data/catalog.ts)
-- Run AFTER 01_schema.sql. Paste into SQL Editor > New query, then Run.
-- Running it again updates the products instead of duplicating them.
-- =====================================================================

insert into public.categories (id, name, image_path, sort_order) values
  ('phones', 'Phones', 'p1.jpg', 1),
  ('electronics', 'Electronics', 'e1.jpg', 2),
  ('women', 'Women''s fashion', 'w1.jpg', 3),
  ('men', 'Men''s fashion', 'm1.jpg', 4),
  ('shoes', 'Shoes & bags', 's2.jpg', 5),
  ('home', 'Home & living', 'h1.jpg', 6),
  ('kitchen', 'Kitchen', 'k1.jpg', 7),
  ('beauty', 'Beauty', 'b2.jpg', 8),
  ('toys', 'Toys & kids', 't2.jpg', 9),
  ('sports', 'Sports', 'sp1.jpg', 10)
on conflict (id) do update set name = excluded.name, image_path = excluded.image_path, sort_order = excluded.sort_order;

insert into public.products (id, category_id, title, description, price, original_price, rating, review_count, sold, stock, options, free_shipping, is_flash_deal, image_path) values
  ('p1', 'phones', 'Budget 4G smartphone, 6.5" screen, 64 GB', 'A big, bright screen, dual SIM and a battery that lasts all day. Good for WhatsApp, M-Pesa, YouTube and everyday photos.', 8499, 11999, 4.4, 1287, 5400, 40, '[{"name":"Colour","values":["Black","Blue","Green"]}]'::jsonb, true, true, 'p1.jpg'),
  ('p2', 'phones', 'Fast charger 33W with USB-C cable', 'Charges most phones from empty to 50% in about 30 minutes. Includes a 1 m braided USB-C cable.', 899, 1500, 4.6, 3410, 12800, 200, '[]'::jsonb, false, true, 'p2.jpg'),
  ('p3', 'phones', 'Shockproof clear phone case', 'Soft, see-through case with reinforced corners that protect against drops.', 350, null, 4.3, 892, 7600, 500, '[]'::jsonb, false, false, 'p3.jpg'),
  ('p4', 'phones', '20,000 mAh power bank with LED display', 'Charges a phone about four times. Two USB ports and one USB-C, with a screen showing how much charge is left.', 2199, 2999, 4.5, 1540, 4300, 80, '[{"name":"Colour","values":["Black","White","Blue"]}]'::jsonb, true, false, 'p4.jpg'),
  ('e1', 'electronics', 'Wireless earbuds with charging case', 'Bluetooth 5.3, touch controls and up to 24 hours of listening with the case.', 1899, 3499, 4.5, 4210, 21000, 150, '[{"name":"Colour","values":["Black","White","Blue"]}]'::jsonb, true, true, 'e1.jpg'),
  ('e2', 'electronics', 'Smart watch, heart rate and step counter', 'Shows calls and messages from your phone, tracks steps and sleep, and lasts about a week on a charge.', 2999, 4999, 4.2, 987, 6100, 60, '[{"name":"Strap","values":["Black","Pink","Grey"]}]'::jsonb, true, false, 'e2.jpg'),
  ('e3', 'electronics', 'Portable Bluetooth speaker, waterproof', 'Loud, clear sound with deep bass. Survives splashes and rain; 12 hours of play.', 2499, null, 4.6, 760, 3200, 45, '[{"name":"Colour","values":["Black","Red","Blue"]}]'::jsonb, true, false, 'e3.jpg'),
  ('e4', 'electronics', 'LED desk lamp with USB charging port', 'Three brightness levels and three colour temperatures. Flexible neck.', 1299, 1799, 4.4, 412, 2100, 70, '[]'::jsonb, false, false, 'e4.jpg'),
  ('w1', 'women', 'Floral summer maxi dress', 'Light, flowing fabric with a tie waist. Perfect for warm days and weekend outings.', 1650, 2400, 4.5, 634, 2900, 90, '[{"name":"Colour","values":["Blue","Red","Yellow"]},{"name":"Size","values":["S","M","L","XL"]}]'::jsonb, true, true, 'w1.jpg'),
  ('w2', 'women', 'Ankara print wrap skirt', 'Bold African print, adjustable wrap fit, falls just below the knee.', 1200, null, 4.7, 318, 1400, 55, '[{"name":"Size","values":["S","M","L","XL"]}]'::jsonb, false, false, 'w2.jpg'),
  ('w3', 'women', 'Knit cardigan, long sleeve', 'Soft and warm for chilly mornings. Button front, two pockets.', 1450, 1900, 4.3, 221, 980, 40, '[{"name":"Colour","values":["Mustard","Cream","Grey"]},{"name":"Size","values":["S","M","L","XL"]}]'::jsonb, false, false, 'w3.jpg'),
  ('m1', 'men', 'Slim-fit cotton shirt', 'Breathable cotton, easy to iron. Smart enough for work, relaxed enough for weekends.', 1150, 1600, 4.4, 540, 3100, 120, '[{"name":"Colour","values":["White","Light blue","Black"]},{"name":"Size","values":["S","M","L","XL"]}]'::jsonb, false, false, 'm1.jpg'),
  ('m2', 'men', 'Stretch denim jeans', 'Classic five-pocket jeans with a little stretch for comfort.', 1800, null, 4.5, 780, 4200, 85, '[{"name":"Waist","values":["30","32","34","36","38"]}]'::jsonb, true, false, 'm2.jpg'),
  ('m3', 'men', 'Pullover hoodie', 'Thick fleece inside, kangaroo pocket and a drawstring hood.', 1700, 2300, 4.6, 412, 2500, 60, '[{"name":"Colour","values":["Black","Grey","Navy"]},{"name":"Size","values":["S","M","L","XL"]}]'::jsonb, true, true, 'm3.jpg'),
  ('s1', 'shoes', 'Lightweight running sneakers', 'Cushioned sole and breathable mesh. Great for jogging, the gym or all-day walking.', 2650, 3800, 4.5, 1320, 7800, 110, '[{"name":"Colour","values":["White","Black","Grey"]},{"name":"Size","values":["39","40","41","42","43","44"]}]'::jsonb, true, true, 's1.jpg'),
  ('s2', 'shoes', 'Leather ankle boots', 'Genuine leather with a sturdy rubber sole. Dresses up or down.', 3900, null, 4.4, 287, 900, 30, '[{"name":"Size","values":["39","40","41","42","43","44"]}]'::jsonb, true, false, 's2.jpg'),
  ('s3', 'shoes', 'Laptop backpack, water resistant', 'Padded sleeve fits laptops up to 15.6". Many pockets and a USB charging port on the side.', 1999, 2800, 4.7, 960, 5200, 75, '[{"name":"Colour","values":["Black","Grey"]}]'::jsonb, true, false, 's3.jpg'),
  ('s4', 'shoes', 'Leather slide sandals', 'Comfortable everyday slides with a soft, cushioned footbed and a leather strap.', 850, null, 4.2, 345, 2600, 140, '[{"name":"Size","values":["39","40","41","42","43","44"]}]'::jsonb, false, false, 's4.jpg'),
  ('h1', 'home', 'Soft fleece throw blanket', 'Warm and cosy for the sofa or bed. 150 × 200 cm, machine washable.', 1350, 1900, 4.8, 702, 3900, 65, '[{"name":"Colour","values":["Grey","Beige","Green"]}]'::jsonb, true, false, 'h1.jpg'),
  ('h2', 'home', 'Set of 4 indoor plant pots', 'Ceramic pots in four sizes with drainage holes and saucers.', 990, null, 4.5, 233, 1100, 50, '[]'::jsonb, false, false, 'h2.jpg'),
  ('h3', 'home', 'Solar LED garden lights, pack of 6', 'Charge in the sun by day, switch on by themselves at night. No wiring needed.', 1499, 2200, 4.3, 516, 2800, 95, '[]'::jsonb, true, true, 'h3.jpg'),
  ('h4', 'home', 'Mosquito net, ceiling hung', 'Fine mesh fits beds up to 6 × 6 ft. Easy to hang from one hook.', 750, null, 4.6, 1890, 9700, 300, '[]'::jsonb, false, false, 'h4.jpg'),
  ('k1', 'kitchen', 'Non-stick frying pan, 28 cm', 'Cooks evenly and cleans easily. Works on gas and electric cookers.', 1250, 1700, 4.5, 840, 4600, 100, '[]'::jsonb, false, false, 'k1.jpg'),
  ('k2', 'kitchen', 'Electric kettle, 1.8 L', 'Boils water fast and switches off on its own when done.', 1599, null, 4.4, 1230, 6300, 70, '[]'::jsonb, true, false, 'k2.jpg'),
  ('k3', 'kitchen', 'Glass storage jars with lids, set of 5', 'Airtight screw lids keep flour, rice, beans and spices fresh. Easy to see what is inside.', 1850, 2500, 4.7, 410, 1700, 45, '[]'::jsonb, true, true, 'k3.jpg'),
  ('k4', 'kitchen', 'Stainless steel cooking set, 3 pots', 'Three sizes with glass lids. Strong handles that stay cool.', 3499, 4800, 4.6, 298, 1200, 25, '[]'::jsonb, true, false, 'k4.jpg'),
  ('b1', 'beauty', 'Shea butter body lotion, 400 ml', 'Deeply moisturising, light scent, absorbs quickly.', 650, null, 4.7, 1560, 8800, 220, '[]'::jsonb, false, false, 'b1.jpg'),
  ('b2', 'beauty', 'Matte lipstick set, 6 shades', 'Long-lasting colour from nude to bold red.', 899, 1400, 4.3, 650, 3500, 130, '[]'::jsonb, false, true, 'b2.jpg'),
  ('b3', 'beauty', 'Hair dryer with diffuser', 'Two heat and two speed settings. The diffuser is great for natural hair.', 2299, null, 4.4, 388, 1500, 40, '[]'::jsonb, true, false, 'b3.jpg'),
  ('t1', 'toys', 'Wooden building blocks, 100 pieces', 'Colourful, smooth-sanded wooden blocks for stacking and building. Ages 3+.', 1450, 1990, 4.8, 520, 2400, 60, '[]'::jsonb, true, false, 't1.jpg'),
  ('t2', 'toys', 'Soft teddy bear, 40 cm', 'Extra soft and cuddly. Makes a lovely gift.', 950, null, 4.9, 840, 4100, 90, '[{"name":"Colour","values":["Brown","White","Pink"]}]'::jsonb, false, false, 't2.jpg'),
  ('sp1', 'sports', 'Size 5 football', 'Match-quality stitched football for grass and turf.', 1100, null, 4.6, 670, 3800, 120, '[]'::jsonb, false, false, 'sp1.jpg'),
  ('sp2', 'sports', 'Non-slip yoga mat, 6 mm', 'Cushioned and grippy, with a carry strap.', 1350, 1800, 4.5, 455, 2200, 70, '[{"name":"Colour","values":["Purple","Blue","Black"]}]'::jsonb, true, false, 'sp2.jpg'),
  ('sp3', 'sports', 'Adjustable dumbbells, pair, 10 kg', 'Add or remove plates to change the weight. Includes a storage case.', 3200, 4200, 4.4, 233, 900, 20, '[]'::jsonb, true, false, 'sp3.jpg')
-- Re-running updates the listing details but never stock or sold: on a live
-- shop those are real counts (stock below zero = units owed on backorder).
on conflict (id) do update set
  category_id = excluded.category_id, title = excluded.title, description = excluded.description,
  price = excluded.price, original_price = excluded.original_price, rating = excluded.rating,
  review_count = excluded.review_count,
  options = excluded.options, free_shipping = excluded.free_shipping,
  is_flash_deal = excluded.is_flash_deal, image_path = excluded.image_path, updated_at = now();

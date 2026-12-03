-- Add specific shopping categories and organize existing sample products.
-- Run after 03_photo_collection.sql. No products are deleted or duplicated.
-- Re-running skips categories already present and only moves the original category assignments.
begin;
insert into public.categories (id, name, image_path, sort_order) values
('iphones', 'iPhones', 'burst/woman-holding-up-iphone.jpg', 11),
('laptops', 'Laptops', 'collection/photo01.jpg', 12),
('sneakers', 'Sneakers', 'collection/photo13.jpg', 13),
('office', 'Office accessories', 'e4.jpg', 14)
on conflict (id) do nothing;

update public.products set category_id = 'laptops' where id = 'collection-01' and category_id = 'electronics';
update public.products set category_id = 'laptops' where id = 'collection-04' and category_id = 'electronics';
update public.products set category_id = 'sneakers' where id = 'collection-13' and category_id = 'shoes';
update public.products set category_id = 'sneakers' where id = 'collection-14' and category_id = 'shoes';
update public.products set category_id = 'sneakers' where id = 'collection-15' and category_id = 'shoes';
update public.products set category_id = 'sneakers' where id = 'collection-16' and category_id = 'shoes';
update public.products set category_id = 'office' where id = 'e4' and category_id = 'electronics';
update public.products set category_id = 'sneakers' where id = 's1' and category_id = 'shoes';
commit;

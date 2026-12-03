# Import the new product photographs

32 selected real Unsplash photographs are included in `assets/images/products/collection/`. Source links and licensing notes are in that folder's `CREDITS.md`. No AI image generation was used.

## Local app

The sample catalogue now contains 66 products, including these 32 new listings. The new photographs are bundled with the app and work offline. When Supabase is configured, its database remains the catalogue source; the new listings appear after the SQL import below.

## Supabase import

1. Open your project's **SQL Editor**.
2. If this is a new database, first run `01_schema.sql`, then `02_seed.sql`. Do not rerun the schema on an existing database.
3. Paste `03_photo_collection.sql` into a new query and run it.
4. Reload Sokoni. The import adds 32 visible listings with zero stock, reviews, and sales. Existing products are left unchanged. Re-running the import skips IDs already present.
5. In **Table Editor > products**, filter IDs starting with `collection-`. Review the sample prices, descriptions, and pictured brands. Enter actual stock only after confirming the seller's inventory and exact product specifications.

No Storage upload is needed: `photoFromPath` resolves these exact `collection/photoNN.jpg` paths to bundled assets. Keep the paths intact and ship the updated app code alongside the database import. Older app builds do not have these bundled photographs.

The photographs illustrate sample listings; they do not establish that Sokoni stocks the pictured brands. All prices are demonstration values in KES. No discounts, reviews, sales, or stock quantities have been invented for these new records.

## Re-download

Run `python scripts/download-product-photos.py` from the project directory. The script downloads only the 32 selected assets and skips files already present. Each JPEG is sized to at most 1200 pixels on its longest edge at quality 85.

Preview: `artifacts/product-photo-review.jpg`.

## New 100-photo collection

Run `04_shopping_categories.sql`, then `05_burst_collection.sql` in Supabase SQL Editor. Reload the updated app. This adds iPhones, Laptops, Sneakers and Office accessories, plus 100 sample listings across the catalogue. The expected total after all seeds is 166 products. These files have not been run against your live database automatically.

The new photographs are from Shopify Burst, not Pinterest or image generation. They are bundled under `assets/images/products/burst/`; no Storage upload is needed. Source URLs and original photo titles are recorded in `src/data/burst-collection.json`. Burst terms: https://www.shopify.com/stock-photos/legal/terms. Prices are illustrative KES amounts and stock remains zero.

Review contact sheets: `artifacts/burst-review-1.jpg` through `burst-review-4.jpg`. Candidate 74 was excluded from the app. Re-download using `python scripts/download-burst-photos.py`; regenerate mappings/import using `python scripts/build-burst-catalog.py`.

Verify after importing:
```sql
select count(*) from public.products where id like 'burst-%'; -- 100
select id, name from public.categories where id in ('iphones', 'laptops', 'sneakers', 'office'); -- 4
```

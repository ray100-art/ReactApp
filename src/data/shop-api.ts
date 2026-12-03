// The ONE place screens get shop data from.
//
// Products and categories come from the Supabase database, and photos from
// its "product-images" storage bucket. If Supabase isn't set up yet
// (.env.local empty), the sample data in catalog.ts is used instead, so the
// app still runs.

import { isSupabaseConfigured, supabase } from '@/lib/supabase';

import * as sample from './catalog';
import { bundledCollectionPhotos } from './product-photos';
import type { Category, Photo, Product, ProductOption } from './catalog';

export type { Category, Photo, Product, ProductOption } from './catalog';

// ---------------------------------------------------------------------------
// Turning database rows into what the screens use
// ---------------------------------------------------------------------------

type CategoryRow = { id: string; name: string; image_path: string | null };

type ProductRow = {
  id: string;
  category_id: string;
  title: string;
  description: string;
  price: number;
  original_price: number | null;
  rating: number | string; // Postgres "numeric" may arrive as text
  review_count: number;
  sold: number;
  stock: number;
  options: ProductOption[] | null;
  free_shipping: boolean;
  is_flash_deal: boolean;
  image_path: string | null;
};

const PRODUCT_COLUMNS =
  'id, category_id, title, description, price, original_price, rating, review_count, sold, stock, options, free_shipping, is_flash_deal, image_path';

// "p1.jpg" -> the photo's public web address in the product-images bucket
export function photoFromPath(path: string | null | undefined): Photo | undefined {
  if (!path) return undefined;
  if (Object.hasOwn(bundledCollectionPhotos, path)) return bundledCollectionPhotos[path];
  return { uri: supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl };
}

function toCategory(row: CategoryRow): Category {
  return { id: row.id, name: row.name, image: photoFromPath(row.image_path) };
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    categoryId: row.category_id,
    title: row.title,
    description: row.description,
    price: row.price,
    originalPrice: row.original_price ?? undefined,
    rating: Number(row.rating),
    reviewCount: row.review_count,
    sold: row.sold,
    stock: row.stock,
    options: row.options ?? [],
    freeShipping: row.free_shipping,
    isFlashDeal: row.is_flash_deal,
    image: photoFromPath(row.image_path),
  };
}

// Supabase reports problems as { error }; screens expect a thrown error
// (useQuery turns it into "Couldn't load this. Try again.")
function check<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

// ---------------------------------------------------------------------------
// What the screens call
// ---------------------------------------------------------------------------

export async function getCategories(): Promise<Category[]> {
  if (!isSupabaseConfigured) return sample.categories;
  const rows = check(
    await supabase.from('categories').select('id, name, image_path').order('sort_order'),
  );
  return (rows as CategoryRow[]).map(toCategory);
}

export async function getCategory(id: string): Promise<Category | null> {
  if (!isSupabaseConfigured) return sample.categories.find((c) => c.id === id) ?? null;
  const row = check(
    await supabase.from('categories').select('id, name, image_path').eq('id', id).maybeSingle(),
  );
  return row ? toCategory(row as CategoryRow) : null;
}

export async function getProduct(id: string): Promise<Product | null> {
  if (!isSupabaseConfigured) return sample.products.find((p) => p.id === id) ?? null;
  const row = check(await supabase.from('products').select(PRODUCT_COLUMNS).eq('id', id).maybeSingle());
  return row ? toProduct(row as ProductRow) : null;
}

export type ProductFilter = {
  categoryId?: string;
  query?: string; // text the shopper typed in the search box
  flashDealsOnly?: boolean;
};

// Search words, with characters that have special meaning in database filters removed
function searchWords(query: string | undefined) {
  return (query ?? '')
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}-]/gu, ''))
    .filter(Boolean)
    .slice(0, 5);
}

export async function getProducts(filter: ProductFilter = {}): Promise<Product[]> {
  const words = searchWords(filter.query);

  if (!isSupabaseConfigured) {
    return sample.products.filter((p) => {
      if (filter.categoryId && p.categoryId !== filter.categoryId) return false;
      if (filter.flashDealsOnly && !p.isFlashDeal) return false;
      const haystack = `${p.title} ${p.description}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
  }

  // Best sellers first. (Only products on sale are visible: the database's
  // security rules hide the rest.)
  const rows: ProductRow[] = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    let request = supabase.from('products').select(PRODUCT_COLUMNS)
      .order('sold', { ascending: false }).order('id');
    if (filter.categoryId) request = request.eq('category_id', filter.categoryId);
    if (filter.flashDealsOnly) request = request.eq('is_flash_deal', true);
    for (const word of words) {
      // Every typed word must appear in the title or the description
      request = request.or(`title.ilike.*${word}*,description.ilike.*${word}*`);
    }
    const page = check(await request.range(offset, offset + pageSize - 1)) as ProductRow[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows.map(toProduct);
}

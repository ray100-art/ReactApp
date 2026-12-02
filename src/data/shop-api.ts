// The ONE place screens get shop data from.
//
// Right now it reads the sample data in catalog.ts. When we add a real
// backend, we only rewrite the inside of these functions (to call the
// server); every screen keeps working unchanged. That's why they're
// all `async`, even though the sample data is instant.

import { categories, products, type Category, type Product } from './catalog';

export type { Category, Photo, Product, ProductOption } from './catalog';

// Pretend network delay so loading states get exercised while we build.
// Set to 0 to make everything instant.
const FAKE_DELAY_MS = 250;

function wait() {
  return new Promise((resolve) => setTimeout(resolve, FAKE_DELAY_MS));
}

export async function getCategories(): Promise<Category[]> {
  await wait();
  return categories;
}

export async function getCategory(id: string): Promise<Category | null> {
  await wait();
  return categories.find((c) => c.id === id) ?? null;
}

export async function getProduct(id: string): Promise<Product | null> {
  await wait();
  return products.find((p) => p.id === id) ?? null;
}

export type ProductFilter = {
  categoryId?: string;
  query?: string; // text the shopper typed in the search box
  flashDealsOnly?: boolean;
};

export async function getProducts(filter: ProductFilter = {}): Promise<Product[]> {
  await wait();
  const words = (filter.query ?? '').toLowerCase().split(/\s+/).filter(Boolean);

  return products.filter((p) => {
    if (filter.categoryId && p.categoryId !== filter.categoryId) return false;
    if (filter.flashDealsOnly && !p.isFlashDeal) return false;
    if (words.length > 0) {
      // Every typed word must appear in the title, description or category name
      const category = categories.find((c) => c.id === p.categoryId)?.name ?? '';
      const haystack = `${p.title} ${p.description} ${category}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    }
    return true;
  });
}

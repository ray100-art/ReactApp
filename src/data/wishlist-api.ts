import { supabase } from '@/lib/supabase';

export type WishlistItem = {
  product_id: string;
  saved_price?: number | null; // the price when saved (from 20_reviews_and_tracking.sql)
  // allow_backorder exists once 10_allow_backorders.sql has run, and saved_price
  // once 20 has, hence the (*)s
  products: { id: string; title: string; price: number; stock: number; image_path: string | null; allow_backorder?: boolean } | null;
};

export async function getWishlist(userId: string): Promise<WishlistItem[]> {
  const rows: WishlistItem[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase.from('wishlist')
      .select('*, products(*)').eq('user_id', userId)
      .order('created_at', { ascending: false }).order('product_id').range(offset, offset + 99);
    if (error) throw new Error('Could not load your wishlist.');
    rows.push(...data as unknown as WishlistItem[]);
    if (data.length < 100) return rows;
  }
}

export async function isWishlisted(userId: string, productId: string): Promise<boolean> {
  const { data, error } = await supabase.from('wishlist').select('product_id')
    .eq('user_id', userId).eq('product_id', productId).maybeSingle();
  if (error) throw new Error('Could not check your wishlist.');
  return !!data;
}

export async function setWishlisted(productId: string, saved: boolean) {
  const { error } = await supabase.rpc('set_wishlist', { p_product_id: productId, p_saved: saved });
  if (error) throw new Error('Could not update your wishlist. Check your connection and try again.');
}

// How much cheaper it is now than when it was saved: 0 when it isn't
export function priceDrop(item: WishlistItem) {
  if (!item.products || !item.saved_price) return 0;
  return Math.max(0, item.saved_price - item.products.price);
}

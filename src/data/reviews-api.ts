import { supabase } from '@/lib/supabase';
export type Review = { id: string; rating: number; body: string; created_at: string };
export type MyReview = Review & { order_item_id: number | string };
export function validateReview(rating: number, body: string) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return 'Choose a rating from 1 to 5.';
  if (body.trim().length < 10 || body.trim().length > 1000) return 'Write 10 to 1,000 characters about your experience.';
  return '';
}
export async function getMyReviews(userId: string): Promise<MyReview[]> {
  const rows: MyReview[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase.from('product_reviews')
      .select('id, order_item_id, rating, body, created_at').eq('user_id', userId)
      .order('created_at', { ascending: false }).order('id').range(offset, offset + 99);
    if (error) throw new Error('Could not load your reviews.');
    rows.push(...data as MyReview[]);
    if (data.length < 100) return rows;
  }
}
export async function getProductReviews(productId: string): Promise<Review[]> {
  const { data, error } = await supabase.rpc('get_product_reviews', { p_product_id: productId });
  if (error) throw new Error('Could not load customer reviews.');
  return data as Review[];
}
export async function submitReview(itemId: string, rating: number, body: string) {
  const message = validateReview(rating, body);
  if (message) throw new Error(message);
  if (!/^[0-9]+$/.test(itemId)) throw new Error('This purchase could not be identified.');
  const { error } = await supabase.rpc('submit_review', { p_item_id: itemId, p_rating: rating, p_body: body.trim() });
  if (error) {
    if (error.message.includes('already been reviewed')) throw new Error('This purchase has already been reviewed. Refresh to see your review.');
    throw new Error('Could not save your review. Check your connection and that the order is delivered, then try again.');
  }
}

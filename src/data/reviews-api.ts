// Product reviews: reading them, and writing, changing or removing your own.
// Only delivered purchases can be reviewed; the database checks that
// (supabase/08_product_reviews.sql and 20_reviews_and_tracking.sql).
import { supabase } from '@/lib/supabase';

export type Review = { id: string; rating: number; body: string; created_at: string; edited?: boolean };
export type MyReview = Review & { order_item_id: number | string; updated_at?: string | null };

// What the shopper sees next to each star rating while choosing one
export const RATING_WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export function validateReview(rating: number, body: string) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return 'Choose a rating from 1 to 5 stars.';
  if (body.trim().length < 10 || body.trim().length > 1000) return 'Write 10 to 1,000 characters about your experience.';
  return '';
}

const isNetworkError = (message: string) => /fetch|network/i.test(message);

export async function getMyReviews(userId: string): Promise<MyReview[]> {
  const rows: MyReview[] = [];
  for (let offset = 0; ; offset += 100) {
    // (*) so updated_at is read once 20_reviews_and_tracking.sql has run
    const { data, error } = await supabase.from('product_reviews')
      .select('*').eq('user_id', userId)
      .order('created_at', { ascending: false }).order('id').range(offset, offset + 99);
    if (error) throw new Error('Could not load your reviews.');
    rows.push(...(data as MyReview[]).map((row) => ({ ...row, edited: !!row.updated_at })));
    if (data.length < 100) return rows;
  }
}

// ---------------------------------------------------------------------------
// A product's reviews
// ---------------------------------------------------------------------------

export const REVIEWS_PER_PAGE = 10;

export type ReviewSummary = {
  count: number;
  average: number; // 0 when there are no reviews
  ratings: number[]; // how many 1-star, 2-star, … 5-star reviews
};

export type ReviewPage = { summary: ReviewSummary; reviews: Review[]; hasMore: boolean };

type ReviewPageJson = {
  summary: { count: number; average: number | string | null; ratings: number[] };
  reviews: Review[];
  has_more: boolean;
};

// The summary and 10 reviews, newest first, starting at `offset`
export async function getProductReviewPage(productId: string, offset = 0): Promise<ReviewPage> {
  const { data, error } = await supabase.rpc('product_reviews_page', { p_product_id: productId, p_offset: offset });
  if (error) {
    // Before 20_reviews_and_tracking.sql: the 20 newest, summed up here
    if (/function|could not find/i.test(error.message) && offset === 0) return olderReviewPage(productId);
    throw new Error('Could not load customer reviews.');
  }
  const page = data as ReviewPageJson;
  return {
    summary: { count: page.summary.count, average: Number(page.summary.average ?? 0), ratings: page.summary.ratings },
    reviews: page.reviews,
    hasMore: page.has_more,
  };
}

async function olderReviewPage(productId: string): Promise<ReviewPage> {
  const { data, error } = await supabase.rpc('get_product_reviews', { p_product_id: productId });
  if (error) throw new Error('Could not load customer reviews.');
  const reviews = data as Review[];
  const ratings = [1, 2, 3, 4, 5].map((stars) => reviews.filter((r) => r.rating === stars).length);
  const average = reviews.length ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10 : 0;
  return { summary: { count: reviews.length, average, ratings }, reviews, hasMore: false };
}

// ---------------------------------------------------------------------------
// Writing, changing and removing your own review
// ---------------------------------------------------------------------------

export async function submitReview(itemId: string, rating: number, body: string) {
  const message = validateReview(rating, body);
  if (message) throw new Error(message);
  if (!/^[0-9]+$/.test(itemId)) throw new Error('This purchase could not be identified.');
  const { error } = await supabase.rpc('submit_review', { p_item_id: itemId, p_rating: rating, p_body: body.trim() });
  if (error) {
    if (error.message.includes('already been reviewed')) throw new Error('This purchase has already been reviewed. Refresh to see your review.');
    if (isNetworkError(error.message)) throw new Error("Couldn't connect. Check your internet connection and try again.");
    throw new Error('Could not save your review. Check that the order is delivered, then try again.');
  }
}

export async function updateReview(reviewId: string, rating: number, body: string) {
  const message = validateReview(rating, body);
  if (message) throw new Error(message);
  const { error } = await supabase.rpc('update_review', { p_review_id: reviewId, p_rating: rating, p_body: body.trim() });
  if (error) throw new Error(reviewChangeError(error.message));
}

export async function deleteReview(reviewId: string) {
  const { error } = await supabase.rpc('delete_review', { p_review_id: reviewId });
  if (error) throw new Error(reviewChangeError(error.message));
}

function reviewChangeError(message: string) {
  if (isNetworkError(message)) return "Couldn't connect. Check your internet connection and try again.";
  if (/could not be found/i.test(message)) return 'This review could not be found. It may already have been removed. Refresh to check.';
  if (/function .* does not exist|could not find the function/i.test(message)) {
    return 'Changing reviews needs the latest database update (supabase/20_reviews_and_tracking.sql).';
  }
  return 'Could not save the change. Please try again.';
}

// The "Customer reviews" part of a product page:
//   * a summary: the average rating, and how many reviews gave each number
//     of stars (a thin bar per star rating)
//   * the reviews, newest first, 10 at a time with "Show more reviews"
// Only reviews of delivered purchases exist, so each one says "Verified purchase".
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Stars } from '@/components/shop/stars';
import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import { getProductReviewPage, REVIEWS_PER_PAGE, type Review, type ReviewPage, type ReviewSummary } from '@/data/reviews-api';
import { useFocusedQuery } from '@/hooks/use-focused-query';
import { formatDate } from '@/utils/format';

export function CustomerReviews({ productId }: { productId: string }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppearance();
  const { data, isLoading, error, retry } = useFocusedQuery(useCallback(() => getProductReviewPage(productId), [productId]));

  // Reviews loaded with "Show more reviews", after the first page. They belong
  // to the first page they follow: a fresh first page (opening the product
  // again) starts the list over.
  const [extra, setExtra] = useState<{ after?: ReviewPage; reviews: Review[]; hasMore: boolean; error: string }>(
    { reviews: [], hasMore: false, error: '' });
  const [loadingMore, setLoadingMore] = useState(false);
  const busy = useRef(false);
  const fresh = extra.after === data && !!data;
  const more = fresh ? extra.reviews : [];
  const hasMore = fresh ? extra.hasMore : data?.hasMore ?? false;
  const moreError = fresh ? extra.error : '';

  async function loadMore() {
    if (busy.current || !data) return;
    busy.current = true; setLoadingMore(true);
    try {
      const next = await getProductReviewPage(productId, data.reviews.length + more.length);
      // Skip any review already shown (one may have been added meanwhile)
      const seen = new Set([...data.reviews, ...more].map((r) => r.id));
      setExtra({ after: data, reviews: [...more, ...next.reviews.filter((r) => !seen.has(r.id))], hasMore: next.hasMore, error: '' });
    } catch {
      setExtra({ after: data, reviews: more, hasMore, error: 'Could not load more reviews. Check your connection and try again.' });
    } finally {
      busy.current = false; setLoadingMore(false);
    }
  }

  const reviews = data ? [...data.reviews, ...more] : [];

  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">Customer reviews</Text>
      {isLoading ? <Text style={styles.body}>Loading reviews…</Text> : error || !data ? (
        <>
          <Text style={styles.body}>Reviews are unavailable right now.</Text>
          <Pressable onPress={retry} accessibilityRole="button" style={styles.action}><Text style={styles.link}>Try again</Text></Pressable>
        </>
      ) : data.summary.count === 0 ? (
        <Text style={styles.body}>No customer reviews yet. Reviews come from shoppers who received this item.</Text>
      ) : (
        <>
          <Summary summary={data.summary} />
          {reviews.map((review) => (
            <View key={review.id} style={styles.review}>
              <View style={styles.reviewTop}>
                <Stars rating={review.rating} />
                <Text style={styles.verified}>Verified purchase</Text>
              </View>
              <Text style={styles.body}>{review.body}</Text>
              <Text style={styles.caption}>{formatDate(new Date(review.created_at))}{review.edited ? ' · Edited' : ''}</Text>
            </View>
          ))}
          {!!moreError && <Text style={styles.error} accessibilityRole="alert">{moreError}</Text>}
          {hasMore && (
            <Pressable onPress={loadMore} disabled={loadingMore} accessibilityRole="button"
              accessibilityLabel={`Show ${REVIEWS_PER_PAGE} more reviews`} accessibilityState={{ busy: loadingMore }}
              style={({ pressed }) => [styles.moreButton, pressed && styles.pressed]}>
              {loadingMore && <ActivityIndicator size="small" color={colors.link} />}
              <Text style={styles.link}>{loadingMore ? 'Loading…' : 'Show more reviews'}</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

// "4.3 ★★★★☆ · 12 reviews", then one line per star rating, 5 stars first
function Summary({ summary }: { summary: ReviewSummary }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppearance();
  const most = Math.max(1, ...summary.ratings);
  return (
    <View style={styles.summary}>
      <View style={styles.average} accessible
        accessibilityLabel={`Average ${summary.average} out of 5 stars, from ${summary.count} ${summary.count === 1 ? 'review' : 'reviews'}`}>
        <Text style={styles.averageNumber}>{summary.average.toFixed(1)}</Text>
        <View style={styles.averageText}>
          <Stars rating={summary.average} size={18} />
          <Text style={styles.caption}>{summary.count.toLocaleString()} {summary.count === 1 ? 'review' : 'reviews'}</Text>
        </View>
      </View>
      <View style={styles.bars}>
        {[5, 4, 3, 2, 1].map((stars) => {
          const count = summary.ratings[stars - 1] ?? 0;
          return (
            <View key={stars} style={styles.barRow} accessible
              accessibilityLabel={`${stars} ${stars === 1 ? 'star' : 'stars'}: ${count} ${count === 1 ? 'review' : 'reviews'}`}>
              <Text style={styles.barLabel}>{stars} ★</Text>
              <View style={styles.barTrack}>
                {count > 0 && <View style={[styles.barFill, { width: `${(count / most) * 100}%`, backgroundColor: colors.star }]} />}
              </View>
              <Text style={styles.barCount}>{count}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  card: { padding: 20, gap: 14, backgroundColor: AppColors.surface, borderRadius: 16 },
  title: { fontSize: 16, fontWeight: '600', color: AppColors.text },
  body: { fontSize: 14, lineHeight: 21, color: AppColors.label },
  caption: { fontSize: 12, lineHeight: 18, color: AppColors.textMuted },
  link: { fontSize: 14, fontWeight: '600', color: AppColors.link },
  error: { fontSize: 14, color: AppColors.error },
  action: { minHeight: 44, justifyContent: 'center' },
  pressed: { opacity: 0.7 },

  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, alignItems: 'center' },
  average: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  averageNumber: { fontSize: 36, lineHeight: 42, fontWeight: '700', color: AppColors.text, fontVariant: ['tabular-nums'] },
  averageText: { gap: 2 },
  bars: { flexGrow: 1, flexBasis: 200, gap: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 30, fontSize: 12, lineHeight: 18, color: AppColors.textMuted, fontVariant: ['tabular-nums'] },
  barTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: AppColors.border, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  barCount: { width: 28, textAlign: 'right', fontSize: 12, lineHeight: 18, color: AppColors.textMuted, fontVariant: ['tabular-nums'] },

  review: { borderTopWidth: 1, borderTopColor: AppColors.border, paddingTop: 14, gap: 6 },
  reviewTop: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  verified: { fontSize: 12, fontWeight: '600', color: AppColors.link },
  moreButton: {
    minHeight: 44, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
    borderRadius: 22, borderWidth: 1, borderColor: AppColors.border,
  },
});

import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';
import { getProductReviews } from '@/data/reviews-api';
import { useFocusedQuery } from '@/hooks/use-focused-query';
import { formatDate } from '@/utils/format';

export function CustomerReviews({ productId }: { productId: string }) {
  const styles = useThemedStyles(createStyles);

  const { data = [], isLoading, error, retry } = useFocusedQuery(useCallback(() => getProductReviews(productId), [productId]));
  return <View style={styles.card}>
    <Text style={styles.title}>Customer reviews</Text>
    {isLoading ? <Text style={styles.body}>Loading reviews…</Text> : error ? <>
      <Text style={styles.body}>Reviews are unavailable right now.</Text>
      <Pressable onPress={retry} accessibilityRole="button" style={styles.action}><Text style={styles.link}>Try again</Text></Pressable>
    </> : data.length === 0 ? <Text style={styles.body}>No customer reviews yet.</Text> : <>
      <Text style={styles.caption}>Latest verified purchase reviews</Text>
      {data.map(review => <View key={review.id} style={styles.review}>
        <Text style={styles.link}>{review.rating}/5 · Verified purchase</Text>
        <Text style={styles.body}>{review.body}</Text>
        <Text style={styles.caption}>{formatDate(new Date(review.created_at))}</Text>
      </View>)}
    </>}
  </View>;
}
const createStyles = (AppColors: Palette) => StyleSheet.create({
  card: { padding: 20, gap: 14, backgroundColor: AppColors.surface, borderRadius: 16 },
  title: { fontSize: 16, fontWeight: '600', color: AppColors.text },
  body: { fontSize: 14, lineHeight: 21, color: AppColors.label },
  caption: { fontSize: 12, lineHeight: 18, color: AppColors.textMuted },
  link: { fontSize: 14, fontWeight: '500', color: AppColors.link },
  action: { minHeight: 44, justifyContent: 'center' },
  review: { borderTopWidth: 1, borderTopColor: AppColors.border, paddingTop: 14, gap: 8 },
});

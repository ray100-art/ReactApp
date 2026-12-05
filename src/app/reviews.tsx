import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppScreen } from '@/components/app-screen';
import { PrimaryButton } from '@/components/auth/buttons';
import { ProductImage } from '@/components/shop/product-image';
import { EmptyState, ErrorState, LoadingState } from '@/components/shop/states';
import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import { useAuth } from '@/context/auth';
import { getMyOrders, type OrderItem } from '@/data/orders-api';
import { getMyReviews, submitReview, validateReview } from '@/data/reviews-api';
import { useFocusedQuery } from '@/hooks/use-focused-query';
import { formatDate } from '@/utils/format';

export default function ReviewsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors: AppColors } = useAppearance();

  const { user } = useAuth();
  const userId = user?.id;
  const { data, isLoading, error, retry } = useFocusedQuery(useCallback(async () => {
    if (!userId) return { orders: [], reviews: [] };
    const [orders, reviews] = await Promise.all([getMyOrders(), getMyReviews(userId)]);
    return { orders, reviews };
  }, [userId]));
  const [tab, setTab] = useState<'pending' | 'reviewed'>('pending');
  const [editing, setEditing] = useState<OrderItem | null>(null);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  async function save() {
    if (locked.current || !editing) return;
    const issue = validateReview(rating, body); setMessage(issue);
    if (issue) return;
    locked.current = true; setBusy(true);
    try {
      await submitReview(editing.key, rating, body);
      setEditing(null); setTab('reviewed'); setNotice('Your review has been published. Thank you.'); retry();
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Please try again.'); }
    finally { locked.current = false; setBusy(false); }
  }
  if (isLoading) return <AppScreen title="My reviews"><LoadingState label="Loading your purchases" /></AppScreen>;
  if (error) return <AppScreen title="My reviews"><ErrorState message="Could not load your reviews. Please try again." onRetry={retry} /></AppScreen>;
  const purchases = (data?.orders ?? []).filter(order => order.status === 'Delivered')
    .flatMap(order => order.items.map(item => ({ item, order: order.id })));
  const reviewed = new Map((data?.reviews ?? []).map(review => [String(review.order_item_id), review]));
  const visible = purchases.filter(({item}) => tab === 'reviewed' ? reviewed.has(item.key) : !reviewed.has(item.key));
  return <AppScreen title={editing ? 'Write a review' : 'My reviews'}>
    <Text style={styles.intro}>Share your experience with items you have received.</Text>
    {!!notice && <Text style={styles.link} accessibilityLiveRegion="polite">{notice}</Text>}
    {editing ? <View style={styles.card}>
      <ProductImage source={editing.image} style={styles.image} />
      <Text style={styles.title}>{editing.title}</Text>
      <Text style={styles.body}>How would you rate this item?</Text>
      <View style={styles.actions} accessibilityRole="radiogroup">
        {[1,2,3,4,5].map(value => <Pressable key={value} disabled={busy} accessibilityRole="radio"
          accessibilityLabel={value + ' out of 5'} accessibilityState={{ selected: rating === value, disabled: busy }}
          onPress={() => { setRating(value); setMessage(''); }} style={[styles.rating, rating === value && styles.selected]}>
          <Text style={styles.title}>{value}</Text>
        </Pressable>)}
      </View>
      <Text style={styles.caption}>1 = Poor · 5 = Excellent</Text>
      <TextInput value={body} onChangeText={value => { setBody(value); setMessage(''); }} multiline maxLength={1000} editable={!busy}
        accessibilityLabel="Your review" placeholder="What did you like? What could be better?" placeholderTextColor={AppColors.textMuted} style={styles.input} />
      <Text style={styles.caption}>{body.length}/1,000 characters. Your review will be public. Keep personal contact details out of it.</Text>
      {!!message && <Text style={styles.error} accessibilityRole="alert">{message}</Text>}
      <PrimaryButton title="Publish review" onPress={save} loading={busy} />
      <Pressable disabled={busy} onPress={() => setEditing(null)} accessibilityRole="button" style={styles.action}><Text style={styles.link}>Cancel</Text></Pressable>
    </View> : <>
      <View style={styles.actions}>
        {(['pending','reviewed'] as const).map(value => <Pressable key={value} accessibilityRole="button"
          accessibilityState={{ selected: tab === value }} onPress={() => setTab(value)} style={[styles.tab, tab === value && styles.selected]}>
          <Text style={styles.link}>{value === 'pending' ? 'To review' : 'Reviewed'} ({purchases.filter(({item}) => value === 'reviewed' ? reviewed.has(item.key) : !reviewed.has(item.key)).length})</Text>
        </Pressable>)}
      </View>
      {!visible.length && <EmptyState icon="package" title={tab === 'pending' ? 'Nothing to review yet' : 'No reviews yet'}
        body={tab === 'pending' ? 'Unreviewed items from delivered orders appear here.' : 'Your published reviews will appear here.'} />}
      {visible.map(({ item, order }) => {
        const review = reviewed.get(item.key);
        return <View key={item.key} style={styles.card}>
          <View style={styles.product}><ProductImage source={item.image} style={styles.image} /><View style={styles.copy}>
            <Text style={styles.title}>{item.title}</Text><Text style={styles.caption}>Order {order}</Text>
            {Object.keys(item.options).length > 0 && <Text style={styles.caption}>{Object.values(item.options).join(' · ')}</Text>}
          </View></View>
          {review ? <><Text style={styles.link}>{review.rating}/5 · Verified purchase</Text><Text style={styles.body}>{review.body}</Text>
            <Text style={styles.caption}>{formatDate(new Date(review.created_at))}</Text></> :
            <PrimaryButton title="Write a review" onPress={() => { setEditing(item); setRating(0); setBody(''); setMessage(''); setNotice(''); }} />}
        </View>;
      })}
      <Pressable onPress={retry} accessibilityRole="button" style={styles.action}><Text style={styles.link}>Refresh reviews</Text></Pressable>
    </>}
  </AppScreen>;
}
const createStyles = (AppColors: Palette) => StyleSheet.create({
  intro: { fontSize: 15, lineHeight: 22, color: AppColors.textMuted },
  card: { padding: 20, gap: 14, backgroundColor: AppColors.surface, borderRadius: 16 },
  title: { fontSize: 16, fontWeight: '600', color: AppColors.text },
  body: { fontSize: 14, lineHeight: 21, color: AppColors.label },
  caption: { fontSize: 12, lineHeight: 18, color: AppColors.textMuted },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rating: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: AppColors.border, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: AppColors.primarySoft, borderColor: AppColors.primary },
  tab: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: AppColors.border },
  link: { fontSize: 14, fontWeight: '500', color: AppColors.link },
  error: { fontSize: 14, color: AppColors.error },
  input: { minHeight: 120, textAlignVertical: 'top', borderWidth: 1, borderColor: AppColors.border, borderRadius: 10, padding: 14, fontSize: 16, color: AppColors.text },
  action: { minHeight: 44, justifyContent: 'center' },
  image: { width: 72, height: 80, borderRadius: 10 },
  product: { flexDirection: 'row', gap: 14 },
  copy: { flex: 1, gap: 6 },
});

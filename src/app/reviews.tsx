// My reviews: the items from delivered orders, to review or already reviewed.
//   * "To review": write a review (stars and a few words)
//   * "Reviewed": your reviews, with Edit and Remove
// An order page can open one item straight away: /reviews?item=123 (the order
// item's number) opens the form for it, or your review of it to edit.
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { PrimaryButton } from '@/components/auth/buttons';
import { ProductImage } from '@/components/shop/product-image';
import { StarPicker, Stars } from '@/components/shop/stars';
import { EmptyState, ErrorState, LoadingState } from '@/components/shop/states';
import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import { useAuth } from '@/context/auth';
import { getMyOrders, type OrderItem } from '@/data/orders-api';
import { deleteReview, getMyReviews, submitReview, updateReview, validateReview, type MyReview } from '@/data/reviews-api';
import { useFocusedQuery } from '@/hooks/use-focused-query';
import { formatDate } from '@/utils/format';

type Purchase = { item: OrderItem; order: string };
type Editing = { item: OrderItem; review?: MyReview };

export default function ReviewsScreen() {
  const styles = useThemedStyles(createStyles);
  const params = useLocalSearchParams<{ item?: string }>();

  const { user } = useAuth();
  const userId = user?.id;
  const { data, isLoading, error, retry } = useFocusedQuery(useCallback(async () => {
    if (!userId) return { orders: [], reviews: [] };
    const [orders, reviews] = await Promise.all([getMyOrders(), getMyReviews(userId)]);
    return { orders, reviews };
  }, [userId]));

  const [tab, setTab] = useState<'pending' | 'reviewed'>('pending');
  const [editing, setEditing] = useState<Editing | null>(null);
  const [linkDone, setLinkDone] = useState(false); // the ?item=… link has been used
  const [notice, setNotice] = useState(''); // what just happened
  const [removing, setRemoving] = useState<string | null>(null); // review id waiting for "Remove review"
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);

  // Items from delivered orders, and the reviews of them
  const purchases: Purchase[] = (data?.orders ?? []).filter((order) => order.status === 'Delivered')
    .flatMap((order) => order.items.map((item) => ({ item, order: order.id })));
  const reviewed = new Map((data?.reviews ?? []).map((review) => [String(review.order_item_id), review]));
  const toReview = purchases.filter(({ item }) => !reviewed.has(item.key));
  const done = purchases.filter(({ item }) => reviewed.has(item.key));

  // Opened from an order page with ?item=…: that item's form comes first
  const linked = !linkDone && params.item ? purchases.find(({ item }) => item.key === params.item) : undefined;
  const form = editing ?? (linked ? { item: linked.item, review: reviewed.get(linked.item.key) } : null);

  function open(item: OrderItem, review?: MyReview) {
    setEditing({ item, review }); setLinkDone(true); setNotice(''); setRemoving(null);
  }
  function closeForm(result?: string) {
    setEditing(null); setLinkDone(true);
    if (result) { setTab('reviewed'); setNotice(result); retry(); }
  }

  async function remove(review: MyReview) {
    if (locked.current) return;
    locked.current = true; setBusy(true);
    try {
      await deleteReview(review.id);
      setRemoving(null); setTab('pending'); setNotice('Your review has been removed.'); retry();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      locked.current = false; setBusy(false);
    }
  }

  if (isLoading) return <AppScreen title="My reviews"><LoadingState label="Loading your purchases" /></AppScreen>;
  if (error) return <AppScreen title="My reviews"><ErrorState message="Could not load your reviews. Please try again." onRetry={retry} /></AppScreen>;
  if (form) {
    return (
      <AppScreen title={form.review ? 'Edit your review' : 'Write a review'}>
        <ReviewForm key={form.item.key} item={form.item} review={form.review} onDone={closeForm} />
      </AppScreen>
    );
  }

  const visible = tab === 'reviewed' ? done : toReview;
  return (
    <AppScreen title="My reviews">
      <Text style={styles.intro}>Share your experience with items you have received.</Text>
      {!!notice && <Text style={styles.notice} accessibilityLiveRegion="polite">{notice}</Text>}

      <View style={styles.tabs} accessibilityRole="tablist">
        {(['pending', 'reviewed'] as const).map((value) => (
          <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: tab === value }}
            onPress={() => { setTab(value); setRemoving(null); }} style={[styles.tab, tab === value && styles.tabSelected]}>
            <Text style={[styles.tabText, tab === value && styles.tabTextSelected]}>
              {value === 'pending' ? `To review (${toReview.length})` : `Reviewed (${done.length})`}
            </Text>
          </Pressable>
        ))}
      </View>

      {!visible.length && (
        <EmptyState icon="package" title={tab === 'pending' ? 'Nothing to review yet' : 'No reviews yet'}
          body={tab === 'pending' ? 'Items from delivered orders appear here, ready to review.' : 'Reviews you publish appear here.'} />
      )}

      {visible.map(({ item, order }) => {
        const review = reviewed.get(item.key);
        const confirming = !!review && removing === review.id;
        return (
          <View key={item.key} style={styles.card}>
            <ItemHeading item={item} order={order} />
            {!review ? (
              <PrimaryButton title="Write a review" onPress={() => open(item)} />
            ) : (
              <>
                <Stars rating={review.rating} size={18} />
                <Text style={styles.body}>{review.body}</Text>
                <Text style={styles.caption}>
                  {formatDate(new Date(review.created_at))}{review.updated_at ? ` · Edited ${formatDate(new Date(review.updated_at))}` : ''}
                </Text>
                {confirming ? (
                  <View style={styles.confirm} accessibilityLiveRegion="polite">
                    <Text style={styles.body}>Remove this review? It disappears from the product page. You can write a new one later.</Text>
                    <View style={styles.actions}>
                      <Pressable disabled={busy} accessibilityRole="button" style={styles.action} onPress={() => remove(review)}>
                        <Text style={styles.danger}>{busy ? 'Removing…' : 'Remove review'}</Text>
                      </Pressable>
                      <Pressable disabled={busy} accessibilityRole="button" style={styles.action} onPress={() => setRemoving(null)}>
                        <Text style={styles.link}>Keep it</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <View style={styles.actions}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Edit your review of ${item.title}`}
                      style={styles.action} onPress={() => open(item, review)}>
                      <Text style={styles.link}>Edit</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Remove your review of ${item.title}`}
                      style={styles.action} onPress={() => { setRemoving(review.id); setNotice(''); }}>
                      <Text style={styles.muted}>Remove</Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}
          </View>
        );
      })}
      <Pressable onPress={retry} accessibilityRole="button" style={styles.action}><Text style={styles.link}>Refresh reviews</Text></Pressable>
    </AppScreen>
  );
}

// The item's photo, name, order and options
function ItemHeading({ item, order }: { item: OrderItem; order?: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.product}>
      <ProductImage source={item.image} style={styles.image} />
      <View style={styles.copy}>
        <Text style={styles.title}>{item.title}</Text>
        {!!order && <Text style={styles.caption}>Order {order}</Text>}
        {Object.keys(item.options).length > 0 && <Text style={styles.caption}>{Object.values(item.options).join(' · ')}</Text>}
      </View>
    </View>
  );
}

// Writing a new review, or changing one. onDone(result): result says what was
// saved, for the list to show; no result means it was cancelled.
function ReviewForm({ item, review, onDone }: { item: OrderItem; review?: MyReview; onDone: (result?: string) => void }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppearance();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [body, setBody] = useState(review?.body ?? '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const length = body.trim().length;

  async function save() {
    if (locked.current) return;
    const issue = validateReview(rating, body);
    if (issue) { setMessage(issue); return; }
    locked.current = true; setBusy(true); setMessage('');
    try {
      if (review) {
        await updateReview(review.id, rating, body);
        onDone('Your review has been updated.');
      } else {
        await submitReview(item.key, rating, body);
        onDone('Your review has been published. Thank you.');
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Please try again.');
      locked.current = false; setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <ItemHeading item={item} />
      <Text style={styles.label}>How would you rate it?</Text>
      <StarPicker value={rating} disabled={busy} onChange={(value) => { setRating(value); setMessage(''); }} />
      <Text style={styles.label}>Tell other shoppers about it</Text>
      <TextInput value={body} onChangeText={(value) => { setBody(value); setMessage(''); }} multiline maxLength={1000} editable={!busy}
        accessibilityLabel="Your review" placeholder="What did you like? What could be better?"
        placeholderTextColor={colors.placeholder} style={styles.input} />
      <Text style={styles.caption}>
        {length < 10 ? `At least 10 characters (${length} so far). ` : `${body.length}/1,000 characters. `}
        Your review is public without your name. Keep phone numbers and other personal details out of it.
      </Text>
      {!!message && <Text style={styles.error} accessibilityRole="alert">{message}</Text>}
      <PrimaryButton title={review ? 'Save changes' : 'Publish review'} onPress={save} loading={busy} />
      <Pressable disabled={busy} onPress={() => onDone()} accessibilityRole="button" style={styles.action}>
        <Text style={styles.link}>Cancel</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  intro: { fontSize: 15, lineHeight: 22, color: AppColors.textMuted },
  notice: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: AppColors.link },
  card: { padding: 20, gap: 12, backgroundColor: AppColors.surface, borderRadius: 16 },
  title: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: AppColors.text },
  label: { fontSize: 15, fontWeight: '600', color: AppColors.text, marginTop: 4 },
  body: { fontSize: 14, lineHeight: 21, color: AppColors.label },
  caption: { fontSize: 12, lineHeight: 18, color: AppColors.textMuted },
  muted: { fontSize: 14, fontWeight: '500', color: AppColors.textMuted },
  link: { fontSize: 14, fontWeight: '600', color: AppColors.link },
  danger: { fontSize: 14, fontWeight: '700', color: AppColors.error },
  error: { fontSize: 14, color: AppColors.error },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tab: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: AppColors.border },
  tabSelected: { backgroundColor: AppColors.primarySoft, borderColor: AppColors.primary },
  tabText: { fontSize: 14, fontWeight: '500', color: AppColors.label },
  tabTextSelected: { fontWeight: '700', color: AppColors.link },
  input: {
    minHeight: 120, textAlignVertical: 'top', borderWidth: 1, borderColor: AppColors.border, borderRadius: 10,
    padding: 14, fontSize: 16, color: AppColors.text, backgroundColor: AppColors.inputBg,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 20 },
  action: { minHeight: 44, justifyContent: 'center' },
  confirm: { gap: 4, padding: 14, borderRadius: 12, backgroundColor: AppColors.dealSoft },
  image: { width: 72, height: 80, borderRadius: 10 },
  product: { flexDirection: 'row', gap: 14 },
  copy: { flex: 1, gap: 4 },
});

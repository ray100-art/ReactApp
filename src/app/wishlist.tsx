import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppScreen, goToShopHome } from '@/components/app-screen';
import { ProductImage } from '@/components/shop/product-image';
import { EmptyState, ErrorState, LoadingState } from '@/components/shop/states';
import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';
import { useAuth } from '@/context/auth';
import { photoFromPath } from '@/data/shop-api';
import { getWishlist, priceDrop, setWishlisted } from '@/data/wishlist-api';
import { useFocusedQuery } from '@/hooks/use-focused-query';
import { formatPrice } from '@/utils/format';

// Saved items, newest first, with their price and stock now. An item that's
// cheaper than when it was saved says so.
export default function WishlistScreen() {
  const { user } = useAuth();
  return user ? <Wishlist key={user.id} userId={user.id} /> : <AppScreen title="Wishlist"><LoadingState label="Loading account" /></AppScreen>;
}
function Wishlist({ userId }: { userId: string }) {
  const styles = useThemedStyles(createStyles);

  const { data, isLoading, error, retry } = useFocusedQuery(useCallback(() => getWishlist(userId), [userId]));
  const [removing, setRemoving] = useState<string>();
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  async function remove(id: string) {
    if (lock.current) return;
    lock.current = true; setRemoving(id); setMessage('');
    try { await setWishlisted(id, false); retry(); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Could not remove this item.'); }
    finally { lock.current = false; setRemoving(undefined); }
  }
  return <AppScreen title="Wishlist">
    <Text style={styles.intro}>A little inspiration for your next purchase. Keep the things you like here.</Text>
    {!!message && <Text accessibilityRole="alert" style={styles.error}>{message}</Text>}
    {isLoading ? <LoadingState label="Loading wishlist" /> : error ? <ErrorState message={error} onRetry={retry} /> : !data?.length ?
      <EmptyState icon="package" title="Make room for your favourites" body="Save items from their product page and find them here whenever you’re ready." actionLabel="Explore the shop" onAction={goToShopHome} /> : <>
        <Text style={styles.count}>{data.length} saved {data.length === 1 ? 'item' : 'items'}</Text>
        {data.map(item => {
          const product = item.products;
          const drop = priceDrop(item);
          return <View key={item.product_id} style={styles.card}>
            <ProductImage source={product ? photoFromPath(product.image_path) : undefined} style={styles.image} />
            <View style={styles.details}>
              <Text style={styles.title}>{product?.title ?? 'Item no longer available'}</Text>
              {product && <><Text style={styles.price}>{formatPrice(product.price)}</Text>
                {drop > 0 && <Text style={styles.drop}>{formatPrice(drop)} less than when you saved it</Text>}
                <Text style={styles.intro}>{product.stock > 0 ? 'In stock' : product.allow_backorder ? 'Available on backorder' : 'Sold out'}</Text></>}
              <View style={styles.actions}>
                {product && <Pressable accessibilityRole="button" style={styles.action} onPress={() => router.push({ pathname: '/product/[id]', params: { id: item.product_id } })}><Text style={styles.link}>View item</Text></Pressable>}
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${product?.title ?? 'unavailable item'} from wishlist`} disabled={!!removing} style={styles.action} onPress={() => remove(item.product_id)}><Text style={styles.intro}>{removing === item.product_id ? 'Removing…' : 'Remove'}</Text></Pressable>
              </View>
            </View>
          </View>;
        })}
      </>}
  </AppScreen>;
}
const createStyles = (AppColors: Palette) => StyleSheet.create({
  intro: { fontSize: 14, lineHeight: 21, color: AppColors.textMuted },
  count: { fontSize: 13, fontWeight: '600', color: AppColors.textMuted },
  card: { flexDirection: 'row', gap: 14, backgroundColor: AppColors.surface, borderRadius: 16, padding: 14 },
  image: { width: 96, height: 112, borderRadius: 10 },
  details: { flex: 1, gap: 6 },
  title: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: AppColors.text },
  price: { fontSize: 16, fontWeight: '600', color: AppColors.text },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  action: { minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontWeight: '600', color: AppColors.link },
  error: { color: AppColors.error },
  drop: { alignSelf: 'flex-start', fontSize: 13, fontWeight: '700', color: AppColors.success, backgroundColor: AppColors.successBg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
});

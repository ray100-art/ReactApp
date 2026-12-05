import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';
import { useAuth } from '@/context/auth';
import { isWishlisted, setWishlisted } from '@/data/wishlist-api';
import { useFocusedQuery } from '@/hooks/use-focused-query';

export function WishlistButton({ productId }: { productId: string }) {
  const { user } = useAuth();
  return <SaveButton key={`${user?.id ?? 'guest'}:${productId}`} userId={user?.id} productId={productId} />;
}

function SaveButton({ userId, productId }: { userId?: string; productId: string }) {
  const styles = useThemedStyles(createStyles);

  const { data: saved, isLoading, error, retry } = useFocusedQuery(useCallback(
    () => userId ? isWishlisted(userId, productId) : Promise.resolve(false), [userId, productId]));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const lock = useRef(false);
  async function toggle() {
    if (!userId) {
      router.push({ pathname: '/login', params: { returnTo: `/product/${encodeURIComponent(productId)}` } });
      return;
    }
    if (lock.current) return;
    if (error) { retry(); return; }
    lock.current = true; setBusy(true); setMessage('');
    try { await setWishlisted(productId, !saved); retry(); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return <View style={styles.group}>
    <Pressable accessibilityRole="button" disabled={busy || isLoading}
      accessibilityState={{ disabled: busy || isLoading }} onPress={toggle} style={styles.button}>
      <Text style={styles.label}>{busy ? 'Updating wishlist…' : isLoading ? 'Checking wishlist…' : error ? 'Retry wishlist' : saved ? 'Saved to wishlist · Remove' : 'Save to wishlist'}</Text>
    </Pressable>
    {!!(message || error) && <Text accessibilityRole="alert" style={styles.error}>{message || error}</Text>}
  </View>;
}
const createStyles = (AppColors: Palette) => StyleSheet.create({
  group: { gap: 8 },
  button: { minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: AppColors.border, backgroundColor: AppColors.surface, justifyContent: 'center', alignItems: 'center', padding: 12 },
  label: { color: AppColors.link, fontSize: 14, fontWeight: '600' },
  error: { color: AppColors.error, fontSize: 13 },
});

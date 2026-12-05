import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { ProductImage } from '@/components/shop/product-image';
import { QuantityStepper } from '@/components/shop/quantity-stepper';
import { EmptyState } from '@/components/shop/states';
import type { Palette } from '@/constants/colors';
import { BACKORDER_DELIVERY_NOTE, backorderNote } from '@/constants/orders';
import { useThemedStyles } from '@/context/appearance';
import { useAuth } from '@/context/auth';
import { useCart, type CartItem } from '@/context/cart';
import { FREE_DELIVERY_FROM, getDeliveryFee } from '@/data/checkout';
import { formatPrice } from '@/utils/format';

export default function CartScreen() {
  const styles = useThemedStyles(createStyles);

  const {
    items, itemCount, subtotal, allItemsShipFree, hasBackorder, notice, dismissNotice, refresh,
    setQuantity, removeItem, restoreItem,
  } = useCart();

  // The cart may have been saved days ago: check prices and stock each time it opens
  useFocusEffect(useCallback(() => {
    refresh();
  }, [refresh]));
  const { isSignedIn } = useAuth();

  // The last thing removed, so it can be put back with "Undo"
  const [removed, setRemoved] = useState<{ item: CartItem; index: number } | null>(null);

  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), 6000);
    return () => clearTimeout(timer);
  }, [removed]);

  function handleRemove(item: CartItem) {
    setRemoved({ item, index: items.indexOf(item) });
    removeItem(item.key);
  }

  function handleUndo() {
    if (removed) {
      restoreItem(removed.item, removed.index);
      setRemoved(null);
    }
  }

  function handleCheckout() {
    // You can fill a cart without an account, but need one to order.
    // After signing in, Login takes them straight on to checkout.
    if (isSignedIn) {
      router.push('/checkout');
    } else {
      router.push({ pathname: '/login', params: { returnTo: '/checkout' } });
    }
  }

  const untilFree = Math.max(0, FREE_DELIVERY_FROM - subtotal);
  const deliveryFee = getDeliveryFee('standard', subtotal, allItemsShipFree);
  const estimatedTotal = subtotal + deliveryFee;
  const deliveryProgress = allItemsShipFree ? 1 : Math.min(1, subtotal / FREE_DELIVERY_FROM);

  const undoBar = removed && (
    <View style={styles.undoBar} accessibilityLiveRegion="polite">
      <Text style={styles.undoText} numberOfLines={1}>
        Removed {removed.item.title}
      </Text>
      <Pressable onPress={handleUndo} hitSlop={8} accessibilityRole="button">
        <Text style={styles.undoLink}>Undo</Text>
      </Pressable>
    </View>
  );

  const noticeBar = !!notice && (
    <View style={styles.notice} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={styles.noticeText}>{notice}</Text>
      <Pressable onPress={dismissNotice} hitSlop={8} accessibilityRole="button" accessibilityLabel="Dismiss cart update">
        <Text style={styles.noticeDismiss}>OK</Text>
      </Pressable>
    </View>
  );

  if (items.length === 0) {
    return (
      <AppScreen inTabs>
        <Text style={styles.title} accessibilityRole="header">
          Your cart
        </Text>
        {noticeBar}
        {undoBar}
        <EmptyState
          icon="cart"
          title="Your cart is empty"
          body="Find something you love and tap “Add to cart”."
          actionLabel="Start shopping"
          onAction={() => router.navigate('/')}
        />
      </AppScreen>
    );
  }

  const footer = (
    <View style={styles.footer}>
      <View style={styles.totalRow}>
        <View style={styles.totalCopy}>
          <Text style={styles.footerLabel}>Estimated total</Text>
          <Text style={styles.footerHint}>With standard delivery</Text>
        </View>
        <Text style={styles.footerTotal}>{formatPrice(estimatedTotal)}</Text>
      </View>
      <Pressable
        onPress={handleCheckout}
        accessibilityRole="button"
        style={({ pressed }) => [styles.checkout, pressed && styles.checkoutPressed]}>
        <Text style={styles.checkoutText}>
          {isSignedIn ? 'Continue to checkout' : 'Sign in to checkout'}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <AppScreen inTabs footer={footer}>
      <View style={styles.heading}>
        <Text style={styles.title} accessibilityRole="header">Your cart</Text>
        <Text style={styles.subtitle}>{itemCount} {itemCount === 1 ? 'item' : 'items'} ready to review</Text>
      </View>

      {noticeBar}
      {undoBar}

      <View style={styles.delivery}>
        <Text style={styles.deliveryTitle}>
          {deliveryFee === 0 ? 'Standard delivery is on us' : 'A little closer to free delivery'}
        </Text>
        <Text style={styles.deliveryText}>
          {untilFree > 0 && !allItemsShipFree
            ? `Add ${formatPrice(untilFree)} more for free standard delivery`
            : 'Your order qualifies for free standard delivery.'}
        </Text>
        <View style={styles.progressTrack} accessible accessibilityRole="progressbar"
          accessibilityLabel="Progress toward free standard delivery"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(deliveryProgress * 100) }}>
          <View style={[styles.progressFill, { width: `${deliveryProgress * 100}%` }]} />
        </View>
      </View>

      <View style={styles.list}>
        {items.map((item) => (
          <View key={item.key} style={styles.item}>
            <View style={styles.productRow}>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/product/[id]', params: { id: item.productId } })
              }
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.title}`}>
              <ProductImage source={item.image} style={styles.thumb} />
            </Pressable>
            <View style={styles.itemBody}>
              <Text style={styles.itemTitle} numberOfLines={2}>
                {item.title}
              </Text>
              {Object.keys(item.options).length > 0 && (
                <Text style={styles.itemOptions}>
                  {Object.entries(item.options)
                    .map(([name, value]) => `${name}: ${value}`)
                    .join(' · ')}
                </Text>
              )}
              <Text style={styles.itemPrice}>{formatPrice(item.price * item.quantity)}</Text>
              <Text style={styles.unitPrice}>{formatPrice(item.price)} each</Text>
              <BackorderLine item={item} style={styles.backorder} />
            </View>
            </View>
              <View style={styles.itemActions}>
                <QuantityStepper
                  value={item.quantity}
                  label={`Quantity for ${item.title}`}
                  onChange={(quantity) => setQuantity(item.key, quantity)}
                  max={item.maxQuantity}
                />
                <Pressable
                  onPress={() => handleRemove(item)}
                  style={({ pressed }) => [styles.removeButton, pressed && styles.removePressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.title}`}>
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              </View>
          </View>
        ))}
      </View>
      <View style={styles.summary}>
        <Text style={styles.summaryTitle} accessibilityRole="header">Order summary</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Items ({itemCount})</Text>
          <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Standard delivery</Text>
          <Text style={[styles.summaryValue, deliveryFee === 0 && styles.freeLabel]}>
            {deliveryFee === 0 ? 'Free' : formatPrice(deliveryFee)}
          </Text>
        </View>
        <View style={[styles.summaryRow, styles.summaryTotal]}>
          <Text style={styles.summaryTitle}>Estimated total</Text>
          <Text style={styles.summaryTitle}>{formatPrice(estimatedTotal)}</Text>
        </View>
        <Text style={styles.footerHint}>You can choose your delivery option at checkout.</Text>
        {hasBackorder && <Text style={styles.backorder}>{BACKORDER_DELIVERY_NOTE}</Text>}
      </View>
      <Pressable onPress={() => router.navigate('/')} accessibilityRole="button"
        style={styles.continueShopping}>
        <Text style={styles.continueText}>Continue shopping</Text>
      </Pressable>
    </AppScreen>
  );
}

function BackorderLine({ item, style }: { item: CartItem; style: object }) {
  const note = backorderNote(item.stock, item.allowBackorder, item.quantity);
  return note ? <Text style={style}>{note}</Text> : null;
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  heading: { gap: 6, paddingTop: 8 },
  title: { fontSize: 30, fontWeight: '600', color: AppColors.text, letterSpacing: -0.8 },
  subtitle: { fontSize: 15, color: AppColors.textMuted, lineHeight: 22 },
  undoBar: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: AppColors.primaryPressed, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14 },
  undoText: { flex: 1, fontSize: 14, color: AppColors.white },
  // White on the dark green bar is 5.5:1; the underline marks it as an action
  undoLink: { fontSize: 14, fontWeight: '700', color: AppColors.white, textDecorationLine: 'underline' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: AppColors.warningBg, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12 },
  noticeText: { flex: 1, fontSize: 14, lineHeight: 20, color: AppColors.warningText },
  noticeDismiss: { fontSize: 14, fontWeight: '700', color: AppColors.warningText, textDecorationLine: 'underline' },
  backorder: { fontSize: 13, lineHeight: 19, fontWeight: '600', color: AppColors.warningText },
  delivery: { backgroundColor: AppColors.primarySoft, borderRadius: 14, padding: 18, gap: 7 },
  deliveryTitle: { fontSize: 15, fontWeight: '600', color: AppColors.link },
  deliveryText: { fontSize: 13, lineHeight: 20, color: AppColors.link },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: AppColors.border, overflow: 'hidden', marginTop: 8 },
  progressFill: { height: '100%', backgroundColor: AppColors.primary, borderRadius: 2 },
  list: { gap: 12 },
  item: { backgroundColor: AppColors.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: AppColors.border, gap: 16 },
  productRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  thumb: { width: 88, height: 104, borderRadius: 10 },
  itemBody: { flex: 1, gap: 5 },
  itemTitle: { fontSize: 16, fontWeight: '500', lineHeight: 23, color: AppColors.text },
  itemOptions: { fontSize: 13, lineHeight: 19, color: AppColors.textMuted },
  itemPrice: { fontSize: 17, fontWeight: '600', color: AppColors.text, marginTop: 5, fontVariant: ['tabular-nums'] },
  unitPrice: { fontSize: 12, lineHeight: 18, color: AppColors.textMuted },
  itemActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  removeButton: { minHeight: 44, paddingHorizontal: 8, justifyContent: 'center', borderRadius: 8 },
  removePressed: { backgroundColor: AppColors.inputBg },
  remove: { fontSize: 13, color: AppColors.textMuted, textDecorationLine: 'underline' },
  summary: { padding: 20, borderRadius: 16, backgroundColor: AppColors.surface, borderWidth: 1, borderColor: AppColors.border, gap: 16 },
  summaryTitle: { fontSize: 16, fontWeight: '600', color: AppColors.text },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  summaryLabel: { fontSize: 14, color: AppColors.textMuted },
  summaryValue: { fontSize: 14, fontWeight: '500', color: AppColors.text, fontVariant: ['tabular-nums'] },
  freeLabel: { color: AppColors.link },
  summaryTotal: { paddingTop: 16, borderTopWidth: 1, borderTopColor: AppColors.border },
  continueShopping: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  continueText: { fontSize: 14, fontWeight: '500', color: AppColors.link },
  footer: { gap: 14 },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
  totalCopy: { gap: 3 },
  footerLabel: { fontSize: 14, fontWeight: '500', color: AppColors.text },
  footerHint: { fontSize: 12, lineHeight: 18, color: AppColors.textMuted },
  footerTotal: { fontSize: 24, fontWeight: '600', letterSpacing: -0.5, color: AppColors.text, fontVariant: ['tabular-nums'] },
  checkout: { minHeight: 52, paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, backgroundColor: AppColors.primaryPressed, alignItems: 'center', justifyContent: 'center' },
  checkoutPressed: { opacity: 0.85 },
  checkoutText: { fontSize: 16, fontWeight: '600', color: AppColors.white, textAlign: 'center' },
});

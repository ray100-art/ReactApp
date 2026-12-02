import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { ProductImage } from '@/components/shop/product-image';
import { QuantityStepper } from '@/components/shop/quantity-stepper';
import { EmptyState } from '@/components/shop/states';
import { AppColors } from '@/constants/colors';
import { useAuth } from '@/context/auth';
import { useCart, type CartItem } from '@/context/cart';
import { FREE_DELIVERY_FROM } from '@/data/checkout';
import { formatPrice } from '@/utils/format';

export default function CartScreen() {
  const { items, itemCount, subtotal, allItemsShipFree, setQuantity, removeItem, restoreItem } =
    useCart();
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

  const untilFree = FREE_DELIVERY_FROM - subtotal;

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

  if (items.length === 0) {
    return (
      <AppScreen inTabs>
        <Text style={styles.title} accessibilityRole="header">
          Cart
        </Text>
        {undoBar}
        <EmptyState
          emoji="🛒"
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
      <View>
        <Text style={styles.footerLabel}>Subtotal</Text>
        <Text style={styles.footerTotal}>{formatPrice(subtotal)}</Text>
      </View>
      <Pressable
        onPress={handleCheckout}
        accessibilityRole="button"
        style={({ pressed }) => [styles.checkout, pressed && styles.checkoutPressed]}>
        <Text style={styles.checkoutText}>
          {isSignedIn ? `Checkout (${itemCount})` : 'Sign in to checkout'}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <AppScreen inTabs footer={footer}>
      <Text style={styles.title} accessibilityRole="header">
        Cart ({itemCount})
      </Text>

      {undoBar}

      <View style={styles.delivery}>
        <Text style={styles.deliveryText}>
          {untilFree > 0 && !allItemsShipFree
            ? `Add ${formatPrice(untilFree)} more for free standard delivery`
            : '🎉 You get free standard delivery'}
        </Text>
      </View>

      <View style={styles.list}>
        {items.map((item) => (
          <View key={item.key} style={styles.item}>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/product/[id]', params: { id: item.productId } })
              }
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.title}`}>
              <ProductImage emoji={item.emoji} color={item.color} size={36} style={styles.thumb} />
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
              <Text style={styles.itemPrice}>{formatPrice(item.price)}</Text>
              <View style={styles.itemActions}>
                <QuantityStepper
                  value={item.quantity}
                  onChange={(quantity) => setQuantity(item.key, quantity)}
                  max={item.maxQuantity}
                />
                <Pressable
                  onPress={() => handleRemove(item)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.title}`}>
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ))}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: AppColors.text,
    letterSpacing: -0.5,
  },
  undoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AppColors.text,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  undoText: {
    flex: 1,
    fontSize: 14,
    color: AppColors.white,
  },
  undoLink: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6EE7B7',
  },
  delivery: {
    backgroundColor: AppColors.primarySoft,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  deliveryText: {
    fontSize: 14,
    fontWeight: '500',
    color: AppColors.primaryPressed,
  },
  list: {
    gap: 10,
  },
  item: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: AppColors.white,
    borderRadius: 14,
    padding: 12,
  },
  thumb: {
    width: 84,
    height: 84,
    borderRadius: 10,
  },
  itemBody: {
    flex: 1,
    gap: 4,
  },
  itemTitle: {
    fontSize: 14,
    lineHeight: 19,
    color: AppColors.text,
  },
  itemOptions: {
    fontSize: 13,
    color: AppColors.textMuted,
  },
  itemPrice: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.text,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  remove: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.textMuted,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  footerLabel: {
    fontSize: 13,
    color: AppColors.textMuted,
  },
  footerTotal: {
    fontSize: 20,
    fontWeight: '800',
    color: AppColors.text,
  },
  checkout: {
    height: 50,
    paddingHorizontal: 24,
    borderRadius: 25,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutPressed: {
    backgroundColor: AppColors.primaryPressed,
  },
  checkoutText: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.white,
  },
});

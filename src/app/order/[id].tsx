import { useCallback } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen, goToShopHome } from '@/components/app-screen';
import { Icon } from '@/components/icon';
import { OrderStatusBadge } from '@/components/shop/order-status';
import { ProductImage } from '@/components/shop/product-image';
import { EmptyState, ErrorState, LoadingState } from '@/components/shop/states';
import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import { deliveryOptions, paymentMethods } from '@/data/checkout';
import { BACKORDER_NOTE, backorderedUnits, getOrder } from '@/data/orders-api';
import { useFocusedQuery } from '@/hooks/use-focused-query';
import { useAuth } from '@/context/auth';
import { OrderProgress } from '@/components/shop/order-progress';
import { formatDate, formatPrice } from '@/utils/format';

// One order, e.g. /order/SK-10001. Straight after checkout it's opened
// with ?placed=1, which adds the "Thank you" banner at the top.
export default function OrderScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors: AppColors } = useAppearance();

  const { id, placed } = useLocalSearchParams<{ id: string; placed?: string }>();
  const { user } = useAuth();
  const userId = user?.id;
  const { data: order, isLoading, error, retry } = useFocusedQuery(useCallback(() => userId ? getOrder(id) : Promise.resolve(null), [id, userId]));

  if (isLoading) {
    return (
      <AppScreen title="Order">
        <LoadingState label="Loading order" />
      </AppScreen>
    );
  }
  if (error) {
    return (
      <AppScreen title="Order">
        <ErrorState message={error} onRetry={retry} />
      </AppScreen>
    );
  }
  if (!order) {
    return (
      <AppScreen title="Order">
        <EmptyState
          icon="help"
          title="Order not found"
          body="We couldn't find this order. It may belong to a different account."
          actionLabel="See my orders"
          onAction={() => router.replace('/orders')}
        />
      </AppScreen>
    );
  }

  const delivery = deliveryOptions.find((d) => d.id === order.delivery);
  const payment = paymentMethods.find((p) => p.id === order.payment);
  const waitingUnits = backorderedUnits(order);

  return (
    <AppScreen title={`Order ${order.id}`}>
      {placed === '1' && (
        <View style={styles.thanks} accessibilityLiveRegion="polite">
          <Icon name="check" size={48} color={AppColors.success} />
          <Text style={styles.thanksTitle}>Thank you, your order is in!</Text>
          <Text style={styles.thanksBody}>
            We&apos;ll call {order.address.phone} when it&apos;s on the way.{' '}
            {waitingUnits > 0
              ? 'Some items are on backorder, so delivery takes longer than usual.'
              : `Expected delivery: ${delivery?.days}.`}
          </Text>
          <Pressable
            onPress={goToShopHome}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
            <Text style={styles.buttonText}>Continue shopping</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.label}>Placed on {formatDate(order.createdAt)}</Text>
          <OrderStatusBadge status={order.status} />
        </View>
      </View>

      {waitingUnits > 0 && (
        <View style={styles.backorder} accessibilityRole="summary">
          <Icon name="package" size={22} color={AppColors.warningText} />
          <View style={styles.itemBody}>
            <Text style={styles.backorderTitle}>
              {waitingUnits} {waitingUnits === 1 ? 'item' : 'items'} on backorder
            </Text>
            <Text style={styles.backorderBody}>{BACKORDER_NOTE}</Text>
          </View>
        </View>
      )}

      <OrderProgress status={order.status} />
      {order.status === 'Delivered' && <Pressable accessibilityRole="button" style={styles.card} onPress={() => router.push('/reviews')}>
        <Text style={styles.sectionTitle}>Review your purchases</Text>
        <Text style={styles.muted}>Share your experience with the items you received.</Text>
      </Pressable>}
      {order.status === 'Delivered' && <Pressable accessibilityRole="button" style={styles.card}
        onPress={() => router.push({ pathname: '/returns', params: { order: order.id } })}>
        <Text style={styles.sectionTitle}>Request a return</Text>
        <Text style={styles.muted}>Tell us about an issue with this delivery.</Text>
      </Pressable>}
      <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-end' }}>
        <Text style={{ color: AppColors.link, fontWeight: '600' }}>Refresh status</Text>
      </Pressable>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Items</Text>
        {order.items.map((item) => (
          <View key={item.key} style={styles.item}>
            <ProductImage source={item.image} style={styles.thumb} />
            <View style={styles.itemBody}>
              <Text style={styles.itemTitle} numberOfLines={2}>
                {item.title}
              </Text>
              {Object.keys(item.options).length > 0 && (
                <Text style={styles.muted}>
                  {Object.entries(item.options)
                    .map(([name, value]) => `${name}: ${value}`)
                    .join(' · ')}
                </Text>
              )}
              <Text style={styles.muted}>
                {item.quantity} × {formatPrice(item.price)}
              </Text>
              {waitingUnits > 0 && item.backordered > 0 && (
                <Text style={styles.itemBackorder}>
                  {item.backordered === item.quantity ? 'On backorder' : `${item.backordered} of ${item.quantity} on backorder`}
                </Text>
              )}
            </View>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Delivery to</Text>
        <Text style={styles.body}>{order.address.fullName}</Text>
        <Text style={styles.body}>{order.address.phone}</Text>
        <Text style={styles.body}>
          {order.address.details}, {order.address.town}
        </Text>
        <Text style={styles.muted}>
          {delivery?.name} ({delivery?.days})
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Payment</Text>
        <Text style={styles.body}>{payment?.name}</Text>
        <View style={styles.row}>
          <Text style={styles.label}>Items</Text>
          <Text style={styles.body}>{formatPrice(order.subtotal)}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>Delivery</Text>
          <Text style={styles.body}>
            {order.deliveryFee === 0 ? 'Free' : formatPrice(order.deliveryFee)}
          </Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.totalLabel}>{formatPrice(order.total)}</Text>
        </View>
      </View>
    </AppScreen>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  thanks: {
    backgroundColor: AppColors.primarySoft,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    gap: 6,
  },
  thanksTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: AppColors.text,
    textAlign: 'center',
  },
  thanksBody: {
    fontSize: 15,
    lineHeight: 21,
    color: AppColors.label,
    textAlign: 'center',
  },
  button: {
    marginTop: 10,
    height: 46,
    paddingHorizontal: 24,
    borderRadius: 23,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    backgroundColor: AppColors.primaryPressed,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: AppColors.white,
  },
  card: {
    backgroundColor: AppColors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.text,
    marginBottom: 2,
  },
  label: {
    fontSize: 15,
    color: AppColors.label,
  },
  body: {
    fontSize: 15,
    color: AppColors.text,
  },
  muted: {
    fontSize: 13,
    color: AppColors.textMuted,
  },
  totalLabel: {
    fontSize: 17,
    fontWeight: '700',
    color: AppColors.text,
  },
  item: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 4,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
  },
  itemBody: {
    flex: 1,
    gap: 2,
  },
  itemTitle: {
    fontSize: 14,
    color: AppColors.text,
  },
  itemBackorder: {
    fontSize: 13,
    fontWeight: '600',
    color: AppColors.warningText,
  },
  backorder: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: AppColors.warningBg,
    borderRadius: 16,
    padding: 16,
  },
  backorderTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: AppColors.warningText,
  },
  backorderBody: {
    fontSize: 14,
    lineHeight: 20,
    color: AppColors.warningText,
  },
});

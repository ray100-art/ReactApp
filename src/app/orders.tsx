import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen, goToShopHome } from '@/components/app-screen';
import { OrderStatusBadge } from '@/components/shop/order-status';
import { ProductImage } from '@/components/shop/product-image';
import { EmptyState, ErrorState, LoadingState } from '@/components/shop/states';
import { AppColors } from '@/constants/colors';
import { getMyOrders } from '@/data/orders-api';
import { useQuery } from '@/hooks/use-query';
import { formatDate, formatPrice } from '@/utils/format';

// Every order the shopper has placed, newest first
export default function OrdersScreen() {
  const { data: orders = [], isLoading, error, retry } = useQuery(() => getMyOrders(), []);

  if (isLoading) {
    return (
      <AppScreen title="My orders">
        <LoadingState label="Loading your orders" />
      </AppScreen>
    );
  }
  if (error) {
    return (
      <AppScreen title="My orders">
        <ErrorState message={error} onRetry={retry} />
      </AppScreen>
    );
  }
  if (orders.length === 0) {
    return (
      <AppScreen title="My orders">
        <EmptyState
          icon="package"
          title="No orders yet"
          body="When you place an order, you can follow it here."
          actionLabel="Start shopping"
          onAction={goToShopHome}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen title="My orders">
      {orders.map((order) => {
        const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
        return (
          <Pressable
            key={order.id}
            onPress={() => router.push({ pathname: '/order/[id]', params: { id: order.id } })}
            accessibilityRole="button"
            accessibilityLabel={`Order ${order.id}, ${order.status}, ${formatPrice(order.total)}`}
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
            <View style={styles.cardTop}>
              <View>
                <Text style={styles.orderId}>Order {order.id}</Text>
                <Text style={styles.date}>{formatDate(order.createdAt)}</Text>
              </View>
              <OrderStatusBadge status={order.status} />
            </View>
            <View style={styles.thumbs}>
              {order.items.slice(0, 4).map((item) => (
                <ProductImage
                  key={item.key} source={item.image}
                  style={styles.thumb}
                />
              ))}
              {order.items.length > 4 && (
                <Text style={styles.more}>+{order.items.length - 4}</Text>
              )}
            </View>
            <Text style={styles.total}>
              {pieces} {pieces === 1 ? 'item' : 'items'} · {formatPrice(order.total)}
            </Text>
          </Pressable>
        );
      })}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: AppColors.white,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  cardPressed: {
    opacity: 0.85,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  orderId: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.text,
  },
  date: {
    fontSize: 13,
    color: AppColors.textMuted,
    marginTop: 2,
  },
  thumbs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 8,
  },
  more: {
    fontSize: 14,
    color: AppColors.textMuted,
  },
  total: {
    fontSize: 15,
    fontWeight: '600',
    color: AppColors.text,
  },
});

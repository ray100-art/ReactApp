import { useCallback } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen, goToShopHome } from '@/components/app-screen';
import { OrderStatusBadge } from '@/components/shop/order-status';
import { ProductImage } from '@/components/shop/product-image';
import { EmptyState, ErrorState, LoadingState } from '@/components/shop/states';
import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';
import { BACKORDER_NOTE, backorderedUnits, getMyOrders } from '@/data/orders-api';
import { useFocusedQuery } from '@/hooks/use-focused-query';
import { useAuth } from '@/context/auth';
import { getOrderStage, orderStages, orderStatusDetail } from '@/data/order-stages';
import { formatDate, formatPrice } from '@/utils/format';

// Every order the shopper has placed, newest first
export default function OrdersScreen() {
  const styles = useThemedStyles(createStyles);

  const { status } = useLocalSearchParams<{ status?: string }>();
  const { user } = useAuth();
  const userId = user?.id;
  const { data: orders = [], isLoading, error, retry } = useFocusedQuery(useCallback(
    () => userId ? getMyOrders() : Promise.resolve([]), [userId]));
  const selected = getOrderStage(status);
  const visibleOrders = orders.filter(order => !selected.status || order.status === selected.status);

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
      <View style={styles.filters}>
        {orderStages.map(stage => <Pressable key={stage.id} accessibilityRole="button"
          accessibilityState={{ selected: stage.id === selected.id }}
          onPress={() => router.setParams({ status: stage.id })}
          style={[styles.filter, stage.id === selected.id && styles.filterSelected]}>
          <Text style={[styles.filterText, stage.id === selected.id && styles.filterTextSelected]}>
            {stage.label} ({orders.filter(order => !stage.status || stage.status === order.status).length})
          </Text>
        </Pressable>)}
      </View>
      <Pressable onPress={retry} accessibilityRole="button" style={styles.refresh}><Text style={styles.filterTextSelected}>Refresh orders</Text></Pressable>
      {visibleOrders.length === 0 && <EmptyState icon="package" title={'No orders in ' + selected.label.toLowerCase()}
        body="Orders will appear here when their status changes." actionLabel="View all orders" onAction={() => router.setParams({ status: 'all' })} />}
      {visibleOrders.map((order) => {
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
            <Text style={styles.statusDetail}>
              {backorderedUnits(order) > 0 ? BACKORDER_NOTE : orderStatusDetail[order.status]}
            </Text>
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

const createStyles = (AppColors: Palette) => StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: AppColors.border, backgroundColor: AppColors.surface },
  filterSelected: { borderColor: AppColors.primary, backgroundColor: AppColors.primarySoft },
  filterText: { fontSize: 13, color: AppColors.textMuted },
  filterTextSelected: { fontSize: 13, fontWeight: '600', color: AppColors.link },
  refresh: { minHeight: 44, alignSelf: 'flex-end', justifyContent: 'center' },
  statusDetail: { fontSize: 14, lineHeight: 21, color: AppColors.textMuted },
  card: {
    backgroundColor: AppColors.surface,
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
    flexWrap: 'wrap',
    gap: 8,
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

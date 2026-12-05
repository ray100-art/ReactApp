import { useAppearance } from '@/context/appearance';
import { StyleSheet, Text, View } from 'react-native';

import type { OrderStatus } from '@/data/orders-api';

// Colour per order status, with the word always shown (never colour alone)
const looks: Record<OrderStatus, { bg: string; fg: string }> = {
  'Awaiting payment': { bg: '#FEE2E2', fg: '#991B1B' },
  Processing: { bg: '#FEF3C7', fg: '#92400E' },
  Shipped: { bg: '#DBEAFE', fg: '#1E40AF' },
  Delivered: { bg: '#DCFCE7', fg: '#166534' },
  Cancelled: { bg: '#F3F4F6', fg: '#4B5563' },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { isDark, colors } = useAppearance();
  const darkLooks: Record<OrderStatus, { bg: string; fg: string }> = {
    'Awaiting payment': { bg: colors.dealSoft, fg: colors.error },
    Processing: { bg: colors.warningBg, fg: colors.warningText },
    Shipped: { bg: '#192F4B', fg: '#BFDBFE' },
    Delivered: { bg: colors.successBg, fg: colors.success },
    Cancelled: { bg: colors.inputBg, fg: colors.textMuted },
  };
  const look = (isDark ? darkLooks : looks)[status];
  return (
    <View style={[styles.badge, { backgroundColor: look.bg }]}>
      <Text style={[styles.text, { color: look.fg }]}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
  },
});

// "Order progress" on an order page: the four steps of a delivery, how far
// the order has got, and when each step happened.
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icon';
import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import type { OrderEvent, OrderStatus } from '@/data/orders-api';
import { cancelledAt, getDeliverySteps, orderStatusDetail } from '@/data/order-stages';
import { formatDateTime } from '@/utils/format';

export function OrderProgress({ status, createdAt, events = [] }: { status: OrderStatus; createdAt?: Date; events?: OrderEvent[] }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppearance();
  const steps = getDeliverySteps(status, createdAt, events);
  const cancelled = status === 'Cancelled' ? cancelledAt(events) : undefined;

  return (
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">Order progress</Text>
      <Text style={styles.description}>
        {orderStatusDetail[status]}{cancelled ? ` Cancelled on ${formatDateTime(cancelled)}.` : ''}
      </Text>
      {steps.map((step, index) => {
        const done = step.state === 'complete' || (step.state === 'current' && status === 'Delivered');
        const when = step.at ? formatDateTime(step.at) : '';
        const caption = done ? (when || 'Done')
          : step.state === 'current' ? (when ? `Now · since ${when}` : 'Now')
          : 'Next step';
        const last = index === steps.length - 1;
        return (
          <View key={step.label} style={styles.row} accessible accessibilityLabel={`${step.label}: ${caption}`}>
            {/* A dot per step, joined by a line; done steps are ticked */}
            <View style={styles.rail}>
              <View style={[styles.dot, step.state !== 'upcoming' && styles.active]}>
                {done ? <Icon name="tick" size={18} color={colors.link} />
                  : <Text style={[styles.number, step.state === 'current' && styles.activeNumber]}>{index + 1}</Text>}
              </View>
              {!last && <View style={[styles.line, step.state === 'complete' && styles.lineDone]} />}
            </View>
            <View style={[styles.copy, !last && styles.copyGap]}>
              <Text style={[styles.label, step.state === 'upcoming' && styles.muted, step.state === 'current' && styles.currentLabel]}>{step.label}</Text>
              <Text style={styles.caption}>{caption}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  card: { backgroundColor: AppColors.surface, borderRadius: 16, padding: 20, gap: 12 },
  title: { fontSize: 17, fontWeight: '600', color: AppColors.text },
  description: { fontSize: 14, lineHeight: 21, color: AppColors.textMuted },
  row: { flexDirection: 'row', gap: 14 },
  rail: { width: 32, alignItems: 'center' },
  dot: {
    width: 32, height: 32, borderRadius: 16, backgroundColor: AppColors.inputBg, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: AppColors.border,
  },
  active: { backgroundColor: AppColors.primarySoft, borderColor: AppColors.primary },
  line: { flex: 1, width: 2, minHeight: 14, marginVertical: 2, backgroundColor: AppColors.border },
  lineDone: { backgroundColor: AppColors.primary },
  number: { fontSize: 13, color: AppColors.textMuted },
  activeNumber: { color: AppColors.link, fontWeight: '700' },
  copy: { flex: 1, gap: 2, paddingTop: 5 },
  copyGap: { paddingBottom: 10 },
  label: { fontSize: 15, fontWeight: '500', color: AppColors.text },
  currentLabel: { fontWeight: '700' },
  muted: { color: AppColors.textMuted },
  caption: { fontSize: 13, lineHeight: 18, color: AppColors.textMuted, fontVariant: ['tabular-nums'] },
});

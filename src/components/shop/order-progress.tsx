import { StyleSheet, Text, View } from 'react-native';
import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';
import type { OrderStatus } from '@/data/orders-api';
import { getDeliverySteps, orderStatusDetail } from '@/data/order-stages';

export function OrderProgress({ status }: { status: OrderStatus }) {
  const styles = useThemedStyles(createStyles);

  return <View style={styles.card}>
    <Text style={styles.title}>Order progress</Text>
    <Text style={styles.description}>{orderStatusDetail[status]}</Text>
    {getDeliverySteps(status).map((step, index) => <View key={step.label} style={styles.row}>
      <View style={[styles.dot, step.state !== 'upcoming' && styles.active]}>
        <Text style={[styles.number, step.state !== 'upcoming' && styles.activeNumber]}>{index + 1}</Text>
      </View>
      <View style={styles.copy}>
        <Text style={[styles.label, step.state === 'upcoming' && styles.muted]}>{step.label}</Text>
        <Text style={styles.caption}>{step.state === 'complete' ? 'Completed' : step.state === 'current' ? (status === 'Delivered' ? 'Completed' : 'Current status') : 'Next step'}</Text>
      </View>
    </View>)}
  </View>;
}
const createStyles = (AppColors: Palette) => StyleSheet.create({
  card: { backgroundColor: AppColors.surface, borderRadius: 16, padding: 20, gap: 16 },
  title: { fontSize: 17, fontWeight: '600', color: AppColors.text },
  description: { fontSize: 14, lineHeight: 21, color: AppColors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  dot: { width: 32, height: 32, borderRadius: 16, backgroundColor: AppColors.inputBg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: AppColors.border },
  active: { backgroundColor: AppColors.primarySoft, borderColor: AppColors.primary },
  number: { fontSize: 13, color: AppColors.textMuted },
  activeNumber: { color: AppColors.link, fontWeight: '600' },
  copy: { flex: 1, gap: 3 },
  label: { fontSize: 14, fontWeight: '500', color: AppColors.text },
  muted: { color: AppColors.textMuted },
  caption: { fontSize: 12, color: AppColors.textMuted },
});

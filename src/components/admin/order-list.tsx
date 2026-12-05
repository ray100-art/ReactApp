// The list of orders on the Orders tab. Phones get compact rows of three
// lines; wide screens get a table with lined-up columns. Tapping an order
// opens it. The screen (src/app/admin/(tabs)/orders.tsx) loads the orders.
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ageLevel, TableCells, TableHead, useTableLayout, WaitingAge, type Column } from '@/components/admin/lists';
import { space, useAdminStyles, type AdminPalette } from '@/components/admin/theme';
import { createAdminStyles, Divider, OrderStatusPill, Panel, PressRow } from '@/components/admin/ui';
import { orderStatusLabel, READINESS_LABELS, type AdminOrderSummary } from '@/data/admin-api';
import { formatAge, formatDate, formatPrice } from '@/utils/format';

const COLUMNS: Column[] = [
  { key: 'order', label: 'Order', width: 112 },
  { key: 'customer', label: 'Customer' },
  { key: 'items', label: 'Items', width: 56, align: 'right' },
  { key: 'total', label: 'Total', width: 112, align: 'right' },
  { key: 'placed', label: 'Placed', width: 128 },
  { key: 'status', label: 'Status', width: 172 },
];
const TABLE_MIN_WIDTH = 900; // narrower than this, the customer column gets cramped

// Orders that haven't gone out yet are counted by how long they've waited
function isUnsent(order: AdminOrderSummary) {
  return order.status === 'pending_payment' || order.status === 'processing';
}

function units(count: number) {
  return `${count} ${count === 1 ? 'unit' : 'units'}`;
}

// Everything a screen reader needs from one row, in one sentence
function describe(order: AdminOrderSummary) {
  const status = order.readiness ? READINESS_LABELS[order.readiness] : orderStatusLabel(order.status);
  const parts = [`Order ${order.orderNumber}`, order.customer, formatPrice(order.total), status];
  if (order.readiness === 'waiting_for_stock') parts.push(`${units(order.unitsShort)} short`);
  if (isUnsent(order)) {
    const level = ageLevel(order.createdAt);
    parts.push(`waiting ${formatAge(order.createdAt)}${level === 'overdue' ? ', overdue' : ''}`);
  } else {
    parts.push(`placed ${formatDate(order.createdAt)}`);
  }
  return parts.join(', ');
}

// showPhone: also show phone numbers on phones (handy when searching by phone)
export function OrderList({ orders, showPhone = false }: { orders: AdminOrderSummary[]; showPhone?: boolean }) {
  const table = useTableLayout(TABLE_MIN_WIDTH);
  return (
    <Panel>
      {table && <TableHead columns={COLUMNS} />}
      {orders.map((order, index) => (
        <View key={order.id}>
          {index > 0 && <Divider />}
          <PressRow
            onPress={() => router.push({ pathname: '/admin/order/[id]', params: { id: order.orderNumber } })}
            accessibilityLabel={describe(order)}>
            {table ? <OrderCells order={order} /> : <OrderLines order={order} showPhone={showPhone} />}
          </PressRow>
        </View>
      ))}
    </Panel>
  );
}

// Phone layout:
//   SK-10231                     KSh 4,350
//   Wanjiru Kamau                  3 items
//   ● Waiting for stock  🕒 Waiting 7 days  2 units short
function OrderLines({ order, showPhone }: { order: AdminOrderSummary; showPhone: boolean }) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.lines}>
      <View style={styles.between}>
        <Text style={[styles.strong, styles.number, styles.flex]}>{order.orderNumber}</Text>
        <Text style={[styles.strong, styles.number]}>{formatPrice(order.total)}</Text>
      </View>
      <View style={styles.between}>
        <Text style={[styles.body, styles.flex]} numberOfLines={2}>{order.customer}</Text>
        <Text style={[styles.muted, styles.number]}>{order.pieces} {order.pieces === 1 ? 'item' : 'items'}</Text>
      </View>
      {showPhone && !!order.phone && <Text style={[styles.muted, styles.number]}>{order.phone}</Text>}
      <View style={styles.wrap}>
        <OrderStatusPill status={order.status} readiness={order.readiness} />
        {isUnsent(order)
          ? <WaitingAge date={order.createdAt} prefix="Waiting " />
          : <Text style={styles.muted}>Placed {formatDate(order.createdAt)}</Text>}
        {order.readiness === 'waiting_for_stock' && order.unitsShort > 0 && (
          <Text style={styles.warning}>{units(order.unitsShort)} short</Text>
        )}
      </View>
    </View>
  );
}

// Wide layout: one table row
function OrderCells({ order }: { order: AdminOrderSummary }) {
  const styles = useAdminStyles(createStyles);
  return (
    <TableCells columns={COLUMNS} cells={{
      order: <Text style={[styles.strong, styles.number]}>{order.orderNumber}</Text>,
      customer: (
        <>
          <Text style={styles.body} numberOfLines={1}>{order.customer}</Text>
          {!!order.phone && <Text style={[styles.muted, styles.number]} numberOfLines={1}>{order.phone}</Text>}
        </>
      ),
      items: <Text style={[styles.body, styles.number]}>{order.pieces}</Text>,
      total: <Text style={[styles.body, styles.number, styles.semibold]}>{formatPrice(order.total)}</Text>,
      placed: isUnsent(order)
        ? <WaitingAge date={order.createdAt} suffix=" ago" />
        : <Text style={[styles.muted, styles.number]}>{formatDate(order.createdAt)}</Text>,
      status: (
        <>
          <OrderStatusPill status={order.status} readiness={order.readiness} />
          {order.readiness === 'waiting_for_stock' && order.unitsShort > 0 && (
            <Text style={styles.short}>{units(order.unitsShort)} short</Text>
          )}
        </>
      ),
    }} />
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  ...createAdminStyles(colors),
  flex: { flex: 1, minWidth: 0 },
  semibold: { fontWeight: '600' },
  lines: { gap: 4 },
  between: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  wrap: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space.md, rowGap: 6, marginTop: 4 },
  short: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: colors.amberText, marginTop: 2 },
});

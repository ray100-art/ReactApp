// The list of return requests (src/app/admin/returns.tsx loads them).
// New requests stand out: a bold order number, an amber "Requested" pill and
// a waiting time that turns amber, then red. Phones get compact rows; wide
// screens get a table. Tap a return to handle it.
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { TableCells, TableHead, useTableLayout, WaitingAge, type Column } from '@/components/admin/lists';
import { space, useAdminStyles, type AdminPalette } from '@/components/admin/theme';
import { createAdminStyles, Divider, Panel, PressRow, ReturnStatusPill } from '@/components/admin/ui';
import { RETURN_STATUS_LABELS, type AdminReturnSummary } from '@/data/admin-api';
import { formatAge, formatDate, formatPrice } from '@/utils/format';

const COLUMNS: Column[] = [
  { key: 'order', label: 'Order', width: 112 },
  { key: 'customer', label: 'Customer' },
  { key: 'reason', label: 'Reason', width: 160 },
  { key: 'total', label: 'Order total', width: 112, align: 'right' },
  { key: 'age', label: 'Requested', width: 128 },
  { key: 'status', label: 'Status', width: 120 },
];
const TABLE_MIN_WIDTH = 880;

// Not finished yet, so its age matters
function isOpen(item: AdminReturnSummary) {
  return item.status === 'requested' || item.status === 'approved' || item.status === 'received';
}

function describe(item: AdminReturnSummary) {
  return [
    `Return for ${item.orderNumber}`, item.customer, item.reason, RETURN_STATUS_LABELS[item.status],
    isOpen(item) ? `waiting ${formatAge(item.createdAt)}` : `requested ${formatDate(item.createdAt)}`,
  ].join(', ');
}

export function ReturnList({ returns }: { returns: AdminReturnSummary[] }) {
  const table = useTableLayout(TABLE_MIN_WIDTH);
  return (
    <Panel>
      {table && <TableHead columns={COLUMNS} />}
      {returns.map((item, index) => (
        <View key={item.id}>
          {index > 0 && <Divider />}
          <PressRow onPress={() => router.push({ pathname: '/admin/return/[id]', params: { id: item.id } })}
            accessibilityLabel={describe(item)}>
            {table ? <ReturnCells item={item} /> : <ReturnLines item={item} />}
          </PressRow>
        </View>
      ))}
    </Panel>
  );
}

// Phone layout:
//   SK-10231                       ● Requested
//   Wanjiru Kamau · Damaged
//   🕒 Waiting 3 days
function ReturnLines({ item }: { item: AdminReturnSummary }) {
  const styles = useAdminStyles(createStyles);
  const isNew = item.status === 'requested';
  return (
    <View style={styles.lines}>
      <View style={styles.between}>
        <Text style={[isNew ? styles.strong : styles.semibold, styles.number, styles.flex]}>{item.orderNumber}</Text>
        <ReturnStatusPill status={item.status} />
      </View>
      <Text style={styles.body}>{item.customer} · {item.reason}</Text>
      {isOpen(item)
        ? <WaitingAge date={item.createdAt} prefix="Waiting " />
        : <Text style={styles.muted}>Requested {formatDate(item.createdAt)}</Text>}
    </View>
  );
}

function ReturnCells({ item }: { item: AdminReturnSummary }) {
  const styles = useAdminStyles(createStyles);
  const isNew = item.status === 'requested';
  return (
    <TableCells columns={COLUMNS} cells={{
      order: <Text style={[isNew ? styles.strong : styles.semibold, styles.number]}>{item.orderNumber}</Text>,
      customer: <Text style={styles.body} numberOfLines={1}>{item.customer}</Text>,
      reason: <Text style={styles.body}>{item.reason}</Text>,
      total: <Text style={[styles.body, styles.number]}>{formatPrice(item.total)}</Text>,
      age: isOpen(item)
        ? <WaitingAge date={item.createdAt} suffix=" ago" />
        : <Text style={[styles.muted, styles.number]}>{formatDate(item.createdAt)}</Text>,
      status: <ReturnStatusPill status={item.status} />,
    }} />
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  ...createAdminStyles(colors),
  flex: { flex: 1, minWidth: 0 },
  semibold: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.text },
  lines: { gap: 4 },
  between: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});

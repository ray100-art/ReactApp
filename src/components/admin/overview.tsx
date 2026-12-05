// What the Overview tab shows, given the dashboard numbers. The screen
// (src/app/admin/(tabs)/index.tsx) loads the data; this file only draws it.
//
//   Needs attention  four tiles: orders to ship, orders waiting for stock,
//                    products to restock, return requests
//   Today            orders placed and their value (not money received),
//                    with a link to the sales report (src/app/admin/sales.tsx)
//   Oldest awaiting dispatch
//   Watch list       low and sold-out products: worth knowing, not urgent
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FigureStrip } from '@/components/admin/detail';
import {
  ageLevel, OVERDUE_DAYS, SLOW_DAYS, TableCells, TableHead, WaitingAge, type Column,
} from '@/components/admin/lists';
import { space, radius, useAdminLayout, useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import {
  createAdminStyles, Divider, ListRow, Message, PageTitle, Panel, PressRow, ReadinessBadge, Section, StatusPill,
  TextButton, toneColors, type Tone,
} from '@/components/admin/ui';
import { goToShopHome } from '@/components/app-screen';
import { Icon, type IconName } from '@/components/icon';
import { LOW_STOCK_LIMIT, type Dashboard } from '@/data/admin-api';
import { formatAge, formatPrice } from '@/utils/format';

function plural(count: number, one: string, many: string) {
  return count === 1 ? one : many;
}

// e.g. "Friday 5 December", in Nairobi time
function todayInNairobi() {
  const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
  try {
    return new Date().toLocaleDateString('en-GB', { ...options, timeZone: 'Africa/Nairobi' });
  } catch {
    return new Date().toLocaleDateString('en-GB', options); // devices without time zone support
  }
}

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------

// The green band at the top of the Overview on phones. (Wide web windows
// have the green sidebar instead, so they get a plain page title.)
export function OverviewHeader() {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const { pagePadding, maxWidth } = useAdminLayout();

  return (
    <View style={styles.header}>
      <View style={[styles.headerInner, { maxWidth, paddingHorizontal: pagePadding }]}>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle} accessibilityRole="header">Sokoni Admin</Text>
          <Text style={styles.headerSubtitle}>{todayInNairobi()} · orders, stock and returns</Text>
        </View>
        <Pressable onPress={goToShopHome} accessibilityRole="link" accessibilityLabel="Shop view: see Sokoni as customers do"
          style={({ pressed }) => [styles.shopButton, pressed && styles.pressed]}>
          <Icon name="store" size={18} color={colors.navText} />
          <Text style={styles.shopButtonText}>Shop view</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function OverviewTitle() {
  return <PageTitle title="Overview" subtitle={`${todayInNairobi()} · what needs doing in the shop`} />;
}

// ---------------------------------------------------------------------------
// Body
// ---------------------------------------------------------------------------

export function OverviewBody({ data, error, isRefreshing, onRefresh }: {
  data: Dashboard; error: string; isRefreshing: boolean; onRefresh: () => void;
}) {
  const styles = useAdminStyles(createStyles);
  const { contentWidth, largeText } = useAdminLayout();
  const twoColumns = contentWidth >= 960 && !largeText;

  return (
    <>
      <NeedsAttention data={data} error={error} isRefreshing={isRefreshing} onRefresh={onRefresh} />
      <Today data={data} />
      <View style={[styles.columns, twoColumns && styles.columnsWide]}>
        <View style={twoColumns && styles.columnMain}>
          <Oldest data={data} />
        </View>
        <View style={twoColumns && styles.column}>
          <WatchList data={data} />
        </View>
      </View>
    </>
  );
}

function NeedsAttention({ data, error, isRefreshing, onRefresh }: {
  data: Dashboard; error: string; isRefreshing: boolean; onRefresh: () => void;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const { contentWidth, largeText } = useAdminLayout();

  const allDone = data.readyToShip + data.waitingForStock + data.restockNeededCount + data.returnRequests === 0;
  const perRow = largeText || contentWidth < 340 ? 1 : contentWidth >= 960 ? 4 : 2;
  const topOwed = data.restockNeeded[0];

  const tiles: TileProps[] = [
    {
      icon: 'truck', tone: 'success', count: data.readyToShip, unit: plural(data.readyToShip, 'order', 'orders'),
      label: 'Ready to ship', context: 'Paid or cash on delivery, every unit on the shelf',
      href: { pathname: '/admin/orders', params: { filter: 'ready' } },
    },
    {
      icon: 'clock', tone: 'warning', count: data.waitingForStock, unit: plural(data.waitingForStock, 'order', 'orders'),
      label: 'Waiting for stock', context: "Can't ship until you restock",
      href: { pathname: '/admin/orders', params: { filter: 'waiting' } },
    },
    {
      icon: 'package', tone: 'warning', count: data.restockNeededCount, unit: plural(data.restockNeededCount, 'product', 'products'),
      label: 'Restock needed',
      context: topOwed ? `Most owed: ${topOwed.title} (${topOwed.owed} ${plural(topOwed.owed, 'unit', 'units')})` : 'Customers are waiting for these',
      href: { pathname: '/admin/products', params: { filter: 'owed' } },
    },
    {
      icon: 'returns', tone: 'info', count: data.returnRequests, unit: plural(data.returnRequests, 'request', 'requests'),
      label: 'Return requests', context: 'New requests to approve or decline',
      href: { pathname: '/admin/returns', params: { filter: 'requested' } },
    },
  ];
  const rows: TileProps[][] = [];
  for (let i = 0; i < tiles.length; i += perRow) rows.push(tiles.slice(i, i + perRow));

  return (
    <Section title="Needs attention"
      action={<TextButton label={isRefreshing ? 'Refreshing…' : 'Refresh'} icon="refresh" onPress={onRefresh} disabled={isRefreshing} />}>
      {!!error && <Message tone="error" text={`Showing the last numbers loaded. ${error}`} />}
      {allDone ? (
        <Panel padded>
          <View style={styles.caughtUp} accessible accessibilityLabel="All caught up. No orders to send, nothing owed and no return requests.">
            <View style={[styles.tileIcon, { backgroundColor: colors.successBg }]}>
              <Icon name="check" size={24} color={colors.successText} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.caughtUpTitle}>All caught up</Text>
              <Text style={styles.muted}>No orders to send, nothing owed and no return requests.</Text>
            </View>
          </View>
        </Panel>
      ) : (
        <View style={styles.tileRows}>
          {rows.map((row, index) => (
            <View key={index} style={styles.tileRow}>
              {row.map((tile) => <Tile key={tile.label} {...tile} />)}
            </View>
          ))}
        </View>
      )}
      {data.awaitingPayment > 0 && (
        <Panel>
          <ListRow icon="wallet" label="Awaiting payment"
            detail="Not counted above: they can't be sent until they're paid"
            count={`${data.awaitingPayment} ${plural(data.awaitingPayment, 'order', 'orders')}`}
            onPress={() => router.push({ pathname: '/admin/orders', params: { filter: 'pending_payment' } })} />
        </Panel>
      )}
    </Section>
  );
}

type TileProps = {
  icon: IconName; tone: Tone; count: number; unit: string; label: string; context: string; href: Href;
};

// A tappable "needs attention" tile. Tiles with nothing to do turn quiet grey.
function Tile({ icon, tone, count, unit, label, context, href }: TileProps) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const active = count > 0;
  const look = toneColors(colors, active ? tone : 'neutral');

  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${count} ${unit}. ${context}`}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.tile, !active && styles.tileQuiet, hovered && styles.tileHovered, pressed && styles.tilePressed,
      ]}>
      <View style={styles.tileTop}>
        <View style={[styles.tileIcon, { backgroundColor: look.bg }]}>
          <Icon name={icon} size={22} color={look.fg} />
        </View>
        <Icon name="chevron" size={20} color={colors.textMuted} />
      </View>
      <View style={styles.tileCount}>
        <Text style={[styles.tileNumber, !active && styles.tileNumberQuiet]}>{count}</Text>
        <Text style={styles.tileUnit}>{unit}</Text>
      </View>
      <Text style={styles.tileLabel}>{label}</Text>
      <Text style={styles.tileContext}>{context}</Text>
    </Pressable>
  );
}

function Today({ data }: { data: Dashboard }) {
  const styles = useAdminStyles(createStyles);
  // All three side by side when there's room; on phones Paid goes below
  return (
    <Section title="Today · Nairobi time"
      action={<TextButton label="Sales report" icon="chart" onPress={() => router.push('/admin/sales')} />}>
      <FigureStrip figures={[
        { label: 'Orders placed', value: String(data.today.orders) },
        { label: 'Ordered value', value: formatPrice(data.today.orderedValue) },
        { label: 'Paid', value: '—', note: 'Payments not connected yet' },
      ]} />
      <Text style={styles.muted}>Cancelled orders aren’t counted. Ordered value is not money received.</Text>
    </Section>
  );
}

const OLDEST_COLUMNS: Column[] = [
  { key: 'order', label: 'Order', width: 110 },
  { key: 'customer', label: 'Customer' },
  { key: 'total', label: 'Total', width: 110, align: 'right' },
  { key: 'waiting', label: 'Waiting', width: 96 },
  { key: 'status', label: 'Status', width: 170 },
];

function Oldest({ data }: { data: Dashboard }) {
  const styles = useAdminStyles(createStyles);
  const { contentWidth, largeText } = useAdminLayout();
  // Aligned columns only when this panel itself is wide enough. From 960 it
  // shares the row with the Watch list, so it gets about 60% of the width.
  const panelWidth = contentWidth >= 960 ? (contentWidth - 28) * 0.6 : contentWidth;
  const columns = !largeText && panelWidth >= 760;

  return (
    <Section title="Oldest awaiting dispatch" subtitle="Unsent orders, oldest first">
      <Panel>
        {data.oldest.length === 0 && (
          <View style={styles.emptyRow}><Text style={styles.body}>No orders waiting to be sent.</Text></View>
        )}
        {data.oldest.length > 0 && columns && <TableHead columns={OLDEST_COLUMNS} />}
        {data.oldest.map((order, index) => (
          <View key={order.id}>
            {index > 0 && <Divider />}
            <PressRow
              onPress={() => router.push({ pathname: '/admin/order/[id]', params: { id: order.orderNumber } })}
              accessibilityLabel={`Order ${order.orderNumber}, ${order.customer}, ${formatPrice(order.total)}, waiting ${formatAge(order.createdAt)}${ageLevel(order.createdAt) === 'overdue' ? ', overdue' : ''}`}>
              {columns ? (
                <TableCells columns={OLDEST_COLUMNS} cells={{
                  order: <Text style={[styles.strong, styles.number]}>{order.orderNumber}</Text>,
                  customer: <Text style={styles.body} numberOfLines={1}>{order.customer}</Text>,
                  total: <Text style={[styles.body, styles.number]}>{formatPrice(order.total)}</Text>,
                  waiting: <WaitingAge date={order.createdAt} />,
                  status: <ReadinessBadge readiness={order.state} />,
                }} />
              ) : (
                <View style={styles.stack}>
                  <View style={styles.lineBetween}>
                    <Text style={[styles.strong, styles.number, styles.flex]}>{order.orderNumber}</Text>
                    <Text style={[styles.strong, styles.number]}>{formatPrice(order.total)}</Text>
                  </View>
                  <Text style={styles.body}>{order.customer}</Text>
                  <View style={styles.lineWrap}>
                    <WaitingAge date={order.createdAt} prefix="Waiting " />
                    <ReadinessBadge readiness={order.state} />
                  </View>
                </View>
              )}
            </PressRow>
          </View>
        ))}
      </Panel>
      <Text style={styles.muted}>
        Ages turn amber after {SLOW_DAYS} days and red after {OVERDUE_DAYS}.
      </Text>
    </Section>
  );
}

function WatchList({ data }: { data: Dashboard }) {
  const styles = useAdminStyles(createStyles);
  return (
    <Section title="Watch list" subtitle={`${LOW_STOCK_LIMIT} or fewer left, or sold out without backorders`}
      action={data.lowStockCount > 0 ? (
        <TextButton label={`See all ${data.lowStockCount}`}
          onPress={() => router.push({ pathname: '/admin/products', params: { filter: 'low' } })} />
      ) : undefined}>
      <Panel tone="muted">
        {data.lowStock.length === 0 && (
          <View style={styles.emptyRow}><Text style={styles.body}>Nothing is running low.</Text></View>
        )}
        {data.lowStock.slice(0, 5).map((product, index) => (
          <View key={product.productId}>
            {index > 0 && <Divider />}
            <PressRow onPress={() => router.push({ pathname: '/admin/product/[id]', params: { id: product.productId } })}
              accessibilityLabel={`${product.title}: ${product.stock > 0 ? `${product.stock} left` : 'sold out'}`}>
              <View style={styles.lineBetween}>
                <Text style={[styles.body, styles.flex]}>{product.title}</Text>
                {product.stock > 0
                  ? <Text style={[styles.lowCount, styles.number]}>{product.stock} left</Text>
                  : <StatusPill label="Sold out" tone="neutral" />}
              </View>
            </PressRow>
          </View>
        ))}
      </Panel>
    </Section>
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  ...createAdminStyles(colors),
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },

  header: { backgroundColor: colors.nav, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.navBorder },
  headerInner: {
    width: '100%', flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.md,
    paddingTop: space.md, paddingBottom: space.lg,
  },
  headerText: { flex: 1, minWidth: 180, gap: 2 },
  headerTitle: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: colors.navText, letterSpacing: -0.6 },
  headerSubtitle: { fontSize: 14, lineHeight: 20, color: colors.navMuted },
  shopButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.navMuted,
  },
  shopButtonText: { fontSize: 15, fontWeight: '700', color: colors.navText },

  columns: { gap: 28 },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0 },
  columnMain: { flex: 3 / 2, minWidth: 0 },

  caughtUp: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  caughtUpTitle: { fontSize: 18, fontWeight: '700', color: colors.successText },

  tileRows: { gap: space.md },
  tileRow: { flexDirection: 'row', gap: space.md },
  tile: {
    flex: 1, minWidth: 0, padding: space.lg, gap: 4, borderRadius: radius.lg,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  tileQuiet: { backgroundColor: colors.surfaceMuted },
  tileHovered: { borderColor: colors.borderStrong },
  tilePressed: { opacity: 0.8 },
  tileTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: space.sm },
  tileIcon: { width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  tileCount: { flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' },
  tileNumber: { fontSize: 30, lineHeight: 36, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  tileNumberQuiet: { color: colors.textMuted },
  tileUnit: { fontSize: 14, fontWeight: '600', color: colors.textMuted },
  tileLabel: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.text },
  tileContext: { fontSize: 14, lineHeight: 20, color: colors.textMuted },


  emptyRow: { paddingHorizontal: space.lg, paddingVertical: space.lg },
  stack: { gap: 4 },
  lineBetween: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  lineWrap: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap', marginTop: 2 },
  lowCount: { fontSize: 15, fontWeight: '700', color: colors.amberText },
});

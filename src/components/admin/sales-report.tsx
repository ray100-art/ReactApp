// What the Sales report screen shows, given the report from the database.
// The screen (src/app/admin/sales.tsx) loads it; this file only draws it.
//
//   Figures       ordered value, orders, average order and pieces sold,
//                 each compared with the period before
//   Chart         ordered value per day (or per week) as bars. Point at or
//                 tap a bar to read its numbers; "Show as table" lists them all
//   Best sellers  the 10 products with the most pieces ordered
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { FigureStrip, type Figure } from '@/components/admin/detail';
import { TableCells, TableHead, useTableLayout, type Column } from '@/components/admin/lists';
import { radius, space, useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import { createAdminStyles, Divider, Message, Panel, PressRow, Section, TextButton } from '@/components/admin/ui';
import { SALES_PERIODS, type BestSeller, type SalesBucket, type SalesReport } from '@/data/admin-api';
import { formatPrice } from '@/utils/format';

// ---------------------------------------------------------------------------
// Words for dates and numbers
// ---------------------------------------------------------------------------

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "5 Dec"
const dayMonth = (date: Date) => `${date.getDate()} ${MONTHS[date.getMonth()]}`;
// "Fri 5 Dec"
const fullDay = (date: Date) => `${DAYS[date.getDay()]} ${dayMonth(date)}`;
// "1–7 Dec", or "29 Nov – 5 Dec" across two months
function dateRange(from: Date, to: Date) {
  if (from.getTime() === to.getTime()) return dayMonth(from);
  if (from.getMonth() === to.getMonth()) return `${from.getDate()}–${dayMonth(to)}`;
  return `${dayMonth(from)} – ${dayMonth(to)}`;
}

const plural = (count: number, one: string, many: string) => `${count.toLocaleString('en-GB')} ${count === 1 ? one : many}`;

// What one bar stands for, in words: "Fri 5 Dec" or "Week of 1–7 Dec"
function bucketName(bucket: SalesBucket, step: SalesReport['step'], isLast: boolean) {
  if (step === 'day') return fullDay(bucket.start);
  return `${isLast ? 'This week so far' : 'Week of'} ${dateRange(bucket.start, bucket.finish)}`;
}

// "Up 12% on the 7 days before", "Down 5% …", "Same as …"
function changeText(now: number, before: number, period: SalesReport['period']) {
  const words = SALES_PERIODS.find((p) => p.id === period)?.before ?? 'the period before';
  if (before === 0) return now === 0 ? `None in ${words} either` : `None in ${words}`;
  const percent = Math.round(((now - before) / before) * 100);
  if (percent === 0) return `Same as ${words}`;
  return `${percent > 0 ? 'Up' : 'Down'} ${Math.abs(percent)}% on ${words}`;
}

// Big totals shortened so they fit a phone: KSh 2.34M from a million up
function shortPrice(amount: number) {
  if (amount < 1_000_000) return formatPrice(amount);
  return `KSh ${(amount / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
}

// Axis numbers: in full under 10,000 (2,500), shortened from there (12K, 1.5M).
// One style for the whole axis, chosen by its top number.
function axisNumber(value: number, top: number) {
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, '');
  if (top >= 1_000_000) return value === 0 ? '0' : `${trim(value / 1_000_000)}M`;
  if (top >= 10_000) return value === 0 ? '0' : `${trim(value / 1_000)}K`;
  return value.toLocaleString('en-GB');
}

// Round gridlines: steps of 1, 2, 2.5 or 5 (times 10, 100, …), at most 4 of them
function axisTicks(max: number) {
  if (max <= 0) return [0, 250, 500, 750, 1000];
  const raw = max / 4;
  const size = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * size).find((n) => n >= raw) ?? 10 * size;
  const count = Math.ceil(max / step);
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

// ---------------------------------------------------------------------------
// The whole report
// ---------------------------------------------------------------------------

export function SalesReportBody({ report, error, isRefreshing }: { report: SalesReport; error: string; isRefreshing: boolean }) {
  const styles = useAdminStyles(createStyles);
  const { totals, previous, cancelled, period } = report;
  const average = totals.orders > 0 ? Math.round(totals.value / totals.orders) : 0;
  const averageBefore = previous.orders > 0 ? Math.round(previous.value / previous.orders) : 0;

  const figures: Figure[] = [
    {
      label: 'Ordered value', value: shortPrice(totals.value), fullValue: formatPrice(totals.value),
      note: changeText(totals.value, previous.value, period),
    },
    { label: 'Orders', value: totals.orders.toLocaleString('en-GB'), note: changeText(totals.orders, previous.orders, period) },
    {
      label: 'Average order', value: totals.orders > 0 ? formatPrice(average) : '—',
      note: totals.orders > 0 ? changeText(average, averageBefore, period) : 'No orders yet',
    },
    { label: 'Pieces sold', value: totals.units.toLocaleString('en-GB'), note: 'In these orders' },
  ];

  return (
    <>
      <Text style={styles.muted} accessibilityLiveRegion="polite">
        {dateRange(report.from, report.to)} · Nairobi time{isRefreshing ? ' · Updating…' : ''}
      </Text>
      {!!error && <Message tone="error" text={`Showing the last report loaded. ${error}`} />}
      <FigureStrip figures={figures} wrapBelow={760} />
      <SalesChart report={report} />
      <BestSellers report={report} />
      <Text style={styles.muted}>
        Cancelled orders aren’t counted
        {cancelled.orders > 0 ? ` (${plural(cancelled.orders, 'order', 'orders')} worth ${formatPrice(cancelled.value)} were cancelled)` : ''}.
        Ordered value includes delivery and isn’t money received: payments aren’t connected yet, and refunds aren’t taken off.
      </Text>
    </>
  );
}

// ---------------------------------------------------------------------------
// Chart
// ---------------------------------------------------------------------------

const PLOT_HEIGHT = 180;
const AXIS_WIDTH = 48;
const LABEL_WIDTH = 64;
// Room each date label along the bottom needs: day names (Mon) are shorter than dates (5 Dec)
const MIN_LABEL_GAP = { short: 34, long: 60 };

type PressState = { pressed: boolean; hovered?: boolean };

function SalesChart({ report }: { report: SalesReport }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  const { buckets, step } = report;
  const ticks = axisTicks(Math.max(...buckets.map((b) => b.value)));
  const top = ticks[ticks.length - 1];
  const slot = width / buckets.length;
  const barWidth = Math.max(2, Math.min(24, slot - 2)); // thin bars, with at least 2px between neighbours
  const lastIndex = buckets.length - 1;

  // Date labels along the bottom: as many as fit, always including the newest
  const gap = report.period === '7d' ? MIN_LABEL_GAP.short : MIN_LABEL_GAP.long;
  const labelEvery = Math.max(1, Math.ceil(gap / Math.max(slot, 1)));
  const labelFor = (bucket: SalesBucket, index: number) => {
    if (report.period === '7d') return index === lastIndex ? 'Today' : DAYS[bucket.start.getDay()];
    return dayMonth(bucket.start);
  };

  const chosen = selected !== null ? buckets[selected] : null;
  const noSales = buckets.every((b) => b.orders === 0);
  const hint = Platform.OS === 'web' ? 'Point at or tap a bar to see its numbers.' : 'Tap a bar to see its numbers.';

  return (
    <Section title={step === 'day' ? 'Ordered value per day' : 'Ordered value per week'}
      subtitle={step === 'day' ? 'In KSh' : 'In KSh. Weeks run Monday to Sunday'}
      action={<TextButton label={asTable ? 'Show as chart' : 'Show as table'} icon={asTable ? 'chart' : 'receipt'}
        onPress={() => setAsTable((value) => !value)} />}>
      {asTable ? (
        <SalesTable report={report} />
      ) : (
        <Panel padded>
          {/* What the chosen bar stands for */}
          <View style={styles.readout} accessibilityLiveRegion="polite">
            {chosen ? (
              <>
                <Text style={styles.strong}>{bucketName(chosen, step, selected === lastIndex)}</Text>
                <Text style={[styles.body, styles.number]}>
                  {formatPrice(chosen.value)} · {plural(chosen.orders, 'order', 'orders')}
                </Text>
              </>
            ) : (
              <Text style={styles.muted}>{noSales ? 'No orders in this period yet.' : hint}</Text>
            )}
          </View>

          <View style={styles.chartRow}>
            {/* Amounts up the side, level with their gridlines */}
            <View style={styles.axis} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {ticks.map((tick) => (
                <Text key={tick} style={[styles.axisText, { bottom: (tick / top) * PLOT_HEIGHT - 9 }]}>
                  {axisNumber(tick, top)}
                </Text>
              ))}
            </View>

            <View style={styles.plot} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
              // On the web, leaving the chart clears the readout again
              {...(Platform.OS === 'web' ? { onPointerLeave: () => setSelected(null) } : {})}>
              {ticks.map((tick) => (
                <View key={tick} style={[styles.gridline, tick === 0 && styles.baseline, { bottom: (tick / top) * PLOT_HEIGHT }]} />
              ))}
              <View style={styles.bars}>
                {width > 0 && buckets.map((bucket, index) => {
                  const height = bucket.value > 0 ? Math.max(2, (bucket.value / top) * PLOT_HEIGHT) : 0;
                  const isChosen = selected === index;
                  return (
                    <Pressable key={bucket.start.toISOString()}
                      onPress={() => setSelected(isChosen ? null : index)}
                      onHoverIn={() => setSelected(index)}
                      onFocus={() => setSelected(index)}
                      accessibilityLabel={`${bucketName(bucket, step, index === lastIndex)}: ${formatPrice(bucket.value)} from ${plural(bucket.orders, 'order', 'orders')}`}
                      style={({ pressed }: PressState) => [styles.slot, isChosen && styles.slotChosen, pressed && styles.slotPressed]}>
                      {height > 0 && (
                        <View style={[styles.bar, { width: barWidth, height, backgroundColor: colors.chart }]} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Dates along the bottom */}
          <View style={styles.dates} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {width > 0 && buckets.map((bucket, index) => (lastIndex - index) % labelEvery === 0 && (
              <Text key={bucket.start.toISOString()} numberOfLines={1}
                style={[styles.dateText, { left: AXIS_WIDTH + index * slot + slot / 2 - LABEL_WIDTH / 2 }]}>
                {labelFor(bucket, index)}
              </Text>
            ))}
          </View>
        </Panel>
      )}
    </Section>
  );
}

// The chart's numbers as a list, newest first
function SalesTable({ report }: { report: SalesReport }) {
  const styles = useAdminStyles(createStyles);
  const columns = useTableLayout(520);
  const lastIndex = report.buckets.length - 1;
  const tableColumns: Column[] = [
    { key: 'when', label: report.step === 'day' ? 'Day' : 'Week' },
    { key: 'orders', label: 'Orders', width: 90, align: 'right' },
    { key: 'value', label: 'Ordered value', width: 140, align: 'right' },
  ];
  const rows = report.buckets.map((bucket, index) => ({ bucket, index })).reverse();

  return (
    <Panel>
      {columns && <TableHead columns={tableColumns} />}
      {rows.map(({ bucket, index }, row) => {
        const name = bucketName(bucket, report.step, index === lastIndex);
        return (
          <View key={bucket.start.toISOString()}>
            {row > 0 && <Divider />}
            <View style={styles.tableRow} accessible
              accessibilityLabel={`${name}: ${formatPrice(bucket.value)} from ${plural(bucket.orders, 'order', 'orders')}`}>
              {columns ? (
                <TableCells columns={tableColumns} cells={{
                  when: <Text style={styles.body}>{name}</Text>,
                  orders: <Text style={[styles.body, styles.number]}>{bucket.orders}</Text>,
                  value: <Text style={[styles.strongish, styles.number]}>{formatPrice(bucket.value)}</Text>,
                }} />
              ) : (
                <View style={styles.lineBetween}>
                  <View style={styles.flex}>
                    <Text style={styles.body}>{name}</Text>
                    <Text style={styles.muted}>{plural(bucket.orders, 'order', 'orders')}</Text>
                  </View>
                  <Text style={[styles.strongish, styles.number]}>{formatPrice(bucket.value)}</Text>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Best sellers
// ---------------------------------------------------------------------------

const BEST_COLUMNS: Column[] = [
  { key: 'rank', label: '#', width: 32 },
  { key: 'product', label: 'Product' },
  { key: 'units', label: 'Pieces', width: 80, align: 'right' },
  { key: 'value', label: 'Value', width: 130, align: 'right' },
];

function BestSellers({ report }: { report: SalesReport }) {
  const styles = useAdminStyles(createStyles);
  const columns = useTableLayout(620);
  const period = SALES_PERIODS.find((p) => p.id === report.period)?.label.toLowerCase() ?? '';

  return (
    <Section title="Best sellers" subtitle={`Most pieces ordered, ${period}. Value is the items only, without delivery`}>
      <Panel>
        {report.bestSellers.length === 0 && (
          <View style={styles.tableRow}><Text style={styles.body}>Nothing sold in this period yet.</Text></View>
        )}
        {report.bestSellers.length > 0 && columns && <TableHead columns={BEST_COLUMNS} />}
        {report.bestSellers.map((item: BestSeller, index) => (
          <View key={item.productId}>
            {index > 0 && <Divider />}
            <PressRow onPress={() => router.push({ pathname: '/admin/product/[id]', params: { id: item.productId } })}
              accessibilityLabel={`Number ${index + 1}: ${item.title}. ${plural(item.units, 'piece', 'pieces')} in ${plural(item.orders, 'order', 'orders')}, ${formatPrice(item.value)}`}>
              {columns ? (
                <TableCells columns={BEST_COLUMNS} cells={{
                  rank: <Text style={[styles.muted, styles.number]}>{index + 1}</Text>,
                  product: <Text style={styles.body} numberOfLines={2}>{item.title}</Text>,
                  units: <Text style={[styles.strongish, styles.number]}>{item.units.toLocaleString('en-GB')}</Text>,
                  value: <Text style={[styles.body, styles.number]}>{formatPrice(item.value)}</Text>,
                }} />
              ) : (
                <View style={styles.bestRow}>
                  <Text style={[styles.rank, styles.number]}>{index + 1}</Text>
                  <View style={styles.flex}>
                    <Text style={styles.body}>{item.title}</Text>
                    <Text style={[styles.muted, styles.number]}>
                      {plural(item.units, 'piece', 'pieces')} · {formatPrice(item.value)}
                    </Text>
                  </View>
                </View>
              )}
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
  strongish: { fontSize: 15, lineHeight: 22, fontWeight: '700', color: colors.text },

  readout: { minHeight: 48, justifyContent: 'center', marginBottom: space.md },
  chartRow: { flexDirection: 'row', height: PLOT_HEIGHT, marginTop: space.sm },
  axis: { width: AXIS_WIDTH, height: PLOT_HEIGHT },
  axisText: {
    position: 'absolute', right: space.sm, fontSize: 12, lineHeight: 18, color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  plot: { flex: 1, height: PLOT_HEIGHT },
  gridline: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth || 1, backgroundColor: colors.border },
  baseline: { height: 1, backgroundColor: colors.borderStrong },
  bars: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, flexDirection: 'row', alignItems: 'flex-end' },
  // The whole column is the touch target, not just the bar
  slot: { flex: 1, height: PLOT_HEIGHT, alignItems: 'center', justifyContent: 'flex-end', borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm },
  slotChosen: { backgroundColor: colors.surfaceMuted },
  slotPressed: { opacity: 0.8 },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  dates: { height: 26, marginTop: 6 },
  dateText: {
    position: 'absolute', top: 0, width: LABEL_WIDTH, textAlign: 'center', fontSize: 12, lineHeight: 18,
    color: colors.textMuted, fontVariant: ['tabular-nums'],
  },

  tableRow: { paddingHorizontal: space.lg, paddingVertical: space.md },
  lineBetween: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  bestRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  rank: { width: 22, fontSize: 15, lineHeight: 22, fontWeight: '700', color: colors.textMuted },
});

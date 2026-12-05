// Pieces the admin lists share: table columns for wide screens, the coloured
// "waiting" age of an order, the "12 orders" line above a list, and the
// "Show more" button below it.
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { space, useAdminLayout, useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import { ActionButton } from '@/components/admin/ui';
import { Icon } from '@/components/icon';
import { formatAge } from '@/utils/format';

// ---------------------------------------------------------------------------
// Order ages
// ---------------------------------------------------------------------------

// Orders waiting longer than this get an amber age; past OVERDUE_DAYS, red
export const SLOW_DAYS = 2;
export const OVERDUE_DAYS = 5;
const DAY = 24 * 60 * 60 * 1000;

function daysSince(date: Date) {
  return (new Date().getTime() - date.getTime()) / DAY;
}

// "slow" and "overdue" also go into screen reader labels
export function ageLevel(date: Date): 'fine' | 'slow' | 'overdue' {
  const days = daysSince(date);
  if (days > OVERDUE_DAYS) return 'overdue';
  if (days > SLOW_DAYS) return 'slow';
  return 'fine';
}

// How long an unsent order has waited, e.g. "Waiting 3 days". Turns amber,
// then red, and gets a clock icon, so it isn't shown by colour alone.
export function WaitingAge({ date, prefix = '', suffix = '' }: { date: Date; prefix?: string; suffix?: string }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const level = ageLevel(date);
  return (
    <View style={styles.age}>
      {level !== 'fine' && <Icon name="clock" size={16} color={level === 'overdue' ? colors.dangerText : colors.amberText} />}
      <Text style={[styles.ageText, level === 'slow' && styles.ageSlow, level === 'overdue' && styles.ageOverdue]}>
        {prefix}{formatAge(date)}{suffix}
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

// One column of a wide-screen table. Without a width it takes the space left.
export type Column = { key: string; label: string; width?: number; align?: 'right' };

// Columns only when there's room for them, and never with very large text
export function useTableLayout(minWidth: number) {
  const { contentWidth, largeText } = useAdminLayout();
  return !largeText && contentWidth >= minWidth;
}

function columnStyle(column: Column): ViewStyle {
  return column.width ? { width: column.width } : { flex: 1, minWidth: 0 };
}

// The grey row of column names at the top of a table
export function TableHead({ columns }: { columns: Column[] }) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.head} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {columns.map((column) => (
        <Text key={column.key} style={[styles.headCell, columnStyle(column), column.align === 'right' && styles.right]}>
          {column.label}
        </Text>
      ))}
    </View>
  );
}

// The cells of one table row, lined up with TableHead. Put it in a PressRow.
export function TableCells({ columns, cells }: { columns: Column[]; cells: Record<string, ReactNode> }) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.cells}>
      {columns.map((column) => (
        <View key={column.key} style={[columnStyle(column), styles.cell, column.align === 'right' && styles.cellRight]}>
          {cells[column.key]}
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Around a list
// ---------------------------------------------------------------------------

// "12 orders", with a small spinner while the list refreshes
export function ListSummary({ text, isRefreshing }: { text: string; isRefreshing: boolean }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <View style={styles.summary} accessibilityLiveRegion="polite">
      <Text style={styles.summaryText}>{text}</Text>
      {isRefreshing && (
        <View style={styles.updating}>
          <ActivityIndicator size="small" color={colors.textMuted} />
          <Text style={styles.summaryText}>Updating…</Text>
        </View>
      )}
    </View>
  );
}

export function ShowMore({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.more}>
      <ActionButton label={label} variant="secondary" onPress={onPress} />
    </View>
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  right: { textAlign: 'right' },

  age: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ageText: { fontSize: 14, lineHeight: 20, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  ageSlow: { color: colors.amberText, fontWeight: '600' },
  ageOverdue: { color: colors.dangerText, fontWeight: '700' },

  head: {
    flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: 10,
    paddingLeft: space.lg, paddingRight: space.lg + 20 + space.md, // lines up with rows that end in an arrow
    backgroundColor: colors.surfaceMuted, borderBottomWidth: 1, borderBottomColor: colors.border,
  },
  headCell: { fontSize: 13, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.4 },
  cells: { flexDirection: 'row', alignItems: 'center', gap: space.lg }, // same gap as the head
  cell: { gap: 2 },
  cellRight: { alignItems: 'flex-end' },

  summary: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap', marginBottom: -space.sm },
  summaryText: { fontSize: 14, lineHeight: 20, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  updating: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  more: { alignItems: 'center' },
});

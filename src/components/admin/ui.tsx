// Building blocks shared by every admin screen, so they all look and behave
// the same: sections, panels, list rows, filter chips, buttons, status pills,
// messages and form rows. Colours come from the admin theme (light and dark);
// every status shows words, never colour alone.
import { useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type PressableStateCallbackType, type ScrollViewInstance, type TextInputProps,
} from 'react-native';

import { space, radius, useAdminLayout, useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import { Icon, type IconName } from '@/components/icon';
import {
  orderStatusLabel, READINESS_LABELS, RETURN_STATUS_LABELS, type DbOrderStatus, type Readiness, type ReturnStatus,
} from '@/data/admin-api';

// On the web, Pressable also reports when the mouse is over it
type PressState = PressableStateCallbackType & { hovered?: boolean };

export type Tone = 'neutral' | 'success' | 'warning' | 'info' | 'danger';

// Background and text colours for each tone
export function toneColors(colors: AdminPalette, tone: Tone) {
  return {
    neutral: { bg: colors.neutralSoft, fg: colors.neutralText, accent: colors.textMuted },
    success: { bg: colors.successBg, fg: colors.successText, accent: colors.success },
    warning: { bg: colors.amberSoft, fg: colors.amberText, accent: colors.amber },
    info: { bg: colors.infoSoft, fg: colors.infoText, accent: colors.info },
    danger: { bg: colors.dangerSoft, fg: colors.dangerText, accent: colors.danger },
  }[tone];
}

// ---------------------------------------------------------------------------
// Page structure
// ---------------------------------------------------------------------------

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.pageTitleRow}>
      <View style={styles.flex}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {action}
    </View>
  );
}

// A titled group on the page background. Put a Panel inside for rows.
export function Section({ title, subtitle, action, children }: {
  title: string; subtitle?: string; action?: ReactNode; children: ReactNode;
}) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.flex}>
          <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
          {!!subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

// A bordered surface for working content. "muted" is for quieter groups.
export function Panel({ children, tone = 'default', padded = false }: {
  children: ReactNode; tone?: 'default' | 'muted'; padded?: boolean;
}) {
  const styles = useAdminStyles(createStyles);
  return <View style={[styles.panel, tone === 'muted' && styles.panelMuted, padded && styles.panelPadded]}>{children}</View>;
}

// A panel with its own title, for detail screens
export function AdminCard({ children, title, action }: { children: ReactNode; title?: string; action?: ReactNode }) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={[styles.panel, styles.panelPadded, styles.card]}>
      {(title || action) && (
        <View style={styles.sectionHeader}>
          {title && <Text style={[styles.cardTitle, styles.flex]} accessibilityRole="header">{title}</Text>}
          {action}
        </View>
      )}
      {children}
    </View>
  );
}

export function Divider({ inset = false }: { inset?: boolean }) {
  const styles = useAdminStyles(createStyles);
  return <View style={[styles.divider, inset && styles.dividerInset]} />;
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

// A tappable row: optional icon, label, detail line, a value and an arrow.
// Use inside a Panel, separated by <Divider />.
export function ListRow({
  label, detail, count, onPress, emphasis = false, icon, accessibilityLabel,
}: {
  label: string; detail?: string; count?: number | string; onPress: () => void;
  emphasis?: boolean; icon?: IconName; accessibilityLabel?: string;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (count !== undefined ? `${label}: ${count}` : label)}
      style={({ pressed, hovered }: PressState) => [styles.row, hovered && styles.rowHovered, pressed && styles.rowPressed]}>
      {icon && (
        <View style={styles.rowIcon}>
          <Icon name={icon} size={20} color={colors.label} />
        </View>
      )}
      <View style={styles.flex}>
        <Text style={[styles.rowLabel, emphasis && styles.rowLabelStrong]}>{label}</Text>
        {!!detail && <Text style={styles.rowDetail}>{detail}</Text>}
      </View>
      {count !== undefined && <Text style={[styles.count, emphasis && styles.countStrong]}>{count}</Text>}
      <Icon name="chevron" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

// A tappable row with your own content, plus the shared padding, hover and
// pressed look. The arrow is added at the end.
export function PressRow({ onPress, accessibilityLabel, children }: {
  onPress: () => void; accessibilityLabel: string; children: ReactNode;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      style={({ pressed, hovered }: PressState) => [styles.row, hovered && styles.rowHovered, pressed && styles.rowPressed]}>
      <View style={styles.flex}>{children}</View>
      <Icon name="chevron" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Filters and search
// ---------------------------------------------------------------------------

// One-of-many choice. Wraps onto more lines where there's room; on phones it
// scrolls sideways instead, and starts scrolled to the chosen chip.
// alwaysWrap: wrap on phones too, for long lists where every choice should
// be visible (e.g. categories in a form).
export function FilterChips<T extends string>({
  options, value, onChange, label, alwaysWrap = false,
}: {
  options: { id: T; label: string }[]; value: T; onChange: (value: T) => void; label: string; alwaysWrap?: boolean;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const { contentWidth } = useAdminLayout();
  const scroller = useRef<ScrollViewInstance>(null);
  const wrap = alwaysWrap || contentWidth >= 600;

  const chips = options.map((option) => {
    const selected = option.id === value;
    return (
      <Pressable key={option.id} onPress={() => onChange(option.id)}
        accessibilityRole="radio" accessibilityState={{ checked: selected }}
        // Bring the chosen chip into view (e.g. "All", the last one)
        onLayout={selected && !wrap ? (event) => {
          scroller.current?.scrollTo({ x: Math.max(0, event.nativeEvent.layout.x - space.lg), animated: false });
        } : undefined}
        style={({ pressed, hovered }: PressState) => [
          styles.chip, hovered && !selected && styles.chipHovered, selected && styles.chipSelected, pressed && styles.pressed,
        ]}>
        {selected && <Icon name="check" size={16} color={colors.onChipSelected} />}
        <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option.label}</Text>
      </Pressable>
    );
  });

  if (wrap) {
    return <View accessibilityLabel={label} accessibilityRole="radiogroup" style={[styles.chips, styles.chipsWrap]}>{chips}</View>;
  }
  return (
    <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={label}
      accessibilityRole="radiogroup" contentContainerStyle={styles.chips} style={styles.chipScroller}>
      {chips}
    </ScrollView>
  );
}

// A filter that's switched on from elsewhere (e.g. "Placed 29 Nov – 5 Dec",
// from the Reports screen), shown as a chip with a cross to remove it.
export function ActiveFilter({ label, onRemove, removeLabel }: { label: string; onRemove: () => void; removeLabel: string }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`${label}. ${removeLabel}`}
      style={({ pressed, hovered }: PressState) => [styles.chip, styles.activeFilter, hovered && styles.chipHovered, pressed && styles.pressed]}>
      <Text style={[styles.chipText, styles.activeFilterText]}>{label}</Text>
      <Icon name="close" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export function SearchBox({ value, onChange, label, placeholder }: {
  value: string; onChange: (value: string) => void; label: string; placeholder: string;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <View style={styles.search}>
      <Icon name="search" size={20} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        style={styles.searchInput}
      />
      {!!value && (
        <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Clear search"
          style={({ pressed }) => [styles.searchClear, pressed && styles.pressed]}>
          <Icon name="close" size={18} color={colors.textMuted} />
        </Pressable>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

// primary: the one most important action (filled green)
// secondary: everything else; danger: cancelling, declining
export function ActionButton({
  label, onPress, variant = 'primary', busy = false, disabled = false, icon, accessibilityHint, grow = false,
}: {
  label: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger';
  busy?: boolean; disabled?: boolean; icon?: IconName; accessibilityHint?: string; grow?: boolean;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const off = disabled || busy;
  const textColor = variant === 'primary' ? colors.onPrimary : variant === 'danger' ? colors.dangerText : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: off, busy }}
      style={({ pressed, hovered }: PressState) => [
        styles.button,
        grow && styles.buttonGrow,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'danger' && styles.buttonDanger,
        hovered && !off && (variant === 'primary' ? styles.buttonPrimaryHover : styles.buttonHover),
        pressed && styles.buttonPressed,
        off && styles.buttonOff,
      ]}>
      {busy ? (
        <>
          <ActivityIndicator color={textColor} />
          <Text style={[styles.buttonText, { color: textColor }]}>Working…</Text>
        </>
      ) : (
        <>
          {icon && <Icon name={icon} size={18} color={textColor} />}
          <Text style={[styles.buttonText, { color: textColor }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

// A quiet text action such as "See all" or "Refresh", still 44 px tall.
// tone="danger" is for destructive actions that shouldn't shout, such as
// "Cancel order": red words, no filled button.
export function TextButton({ label, onPress, icon, disabled = false, accessibilityLabel, accessibilityHint, tone = 'default' }: {
  label: string; onPress: () => void; icon?: IconName; disabled?: boolean;
  accessibilityLabel?: string; accessibilityHint?: string; tone?: 'default' | 'danger';
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const danger = tone === 'danger';
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label} accessibilityHint={accessibilityHint} accessibilityState={{ disabled }}
      style={({ pressed, hovered }: PressState) => [
        styles.textButton, hovered && (danger ? styles.textButtonDangerHover : styles.textButtonHover),
        pressed && styles.pressed, disabled && styles.buttonOff,
      ]}>
      {icon && <Icon name={icon} size={18} color={danger ? colors.dangerText : colors.link} />}
      <Text style={[styles.textButtonText, danger && styles.textButtonDanger]}>{label}</Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------

// A small rounded label with a dot, e.g. "● Ready to ship"
export function StatusPill({ label, tone = 'neutral', dot = true }: { label: string; tone?: Tone; dot?: boolean }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const look = toneColors(colors, tone);
  return (
    <View style={[styles.pill, { backgroundColor: look.bg }]}>
      {dot && <View style={[styles.pillDot, { backgroundColor: look.accent }]} />}
      <Text style={[styles.pillText, { color: look.fg }]}>{label}</Text>
    </View>
  );
}

export function Tag({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return <StatusPill label={label} tone={tone} dot={false} />;
}

const READINESS_TONES: Record<Readiness, Tone> = {
  ready: 'success',
  waiting_for_stock: 'warning',
  awaiting_payment: 'neutral',
};

// Where an unshipped order stands
export function ReadinessBadge({ readiness }: { readiness: Readiness }) {
  return <StatusPill label={READINESS_LABELS[readiness]} tone={READINESS_TONES[readiness]} />;
}

const STATUS_TONES: Record<DbOrderStatus, Tone> = {
  pending_payment: 'neutral',
  processing: 'neutral',
  shipped: 'info',
  delivered: 'success',
  cancelled: 'neutral',
};

// One pill per order: unsent orders say whether they can go out
// ("Ready to ship", "Waiting for stock"); the rest say their status.
export function OrderStatusPill({ status, readiness }: { status: DbOrderStatus; readiness?: Readiness }) {
  if (readiness) return <ReadinessBadge readiness={readiness} />;
  return <StatusPill label={orderStatusLabel(status)} tone={STATUS_TONES[status]} />;
}

const RETURN_STATUS_TONES: Record<ReturnStatus, Tone> = {
  requested: 'warning', // needs a decision
  approved: 'info', // waiting for the goods to come back
  received: 'warning', // a refund is due
  refunded: 'success',
  declined: 'neutral',
};

export function ReturnStatusPill({ status }: { status: ReturnStatus }) {
  return <StatusPill label={RETURN_STATUS_LABELS[status]} tone={RETURN_STATUS_TONES[status]} />;
}

// Result of an action, or a note that needs attention
export function Message({ tone, text }: { tone: 'success' | 'error' | 'warning' | 'info'; text: string }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  if (!text) return null;
  const look = toneColors(colors, tone === 'error' ? 'danger' : tone);
  const icon: IconName = tone === 'success' ? 'check' : tone === 'info' ? 'help' : 'warning';
  return (
    <View style={[styles.message, { backgroundColor: look.bg, borderColor: look.accent }]}
      accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon name={icon} size={20} color={look.fg} />
      <Text style={[styles.messageText, { color: look.fg }]}>{text}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Forms and details
// ---------------------------------------------------------------------------

export function ToggleRow({
  label, detail, value, onChange, disabled,
}: {
  label: string; detail: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <View style={styles.toggleRow}>
      <View style={styles.flex}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowDetail}>{detail}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ true: colors.primaryPressed, false: colors.borderStrong }}
        thumbColor={colors.white}
      />
    </View>
  );
}

// A labelled text box in the admin colours. hint explains what the value
// does; error replaces it when the value is wrong.
export function Field({ label, hint, error, ...inputProps }: Omit<TextInputProps, 'style'> & {
  label: string; hint?: string; error?: string;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error || hint}
        placeholderTextColor={colors.textMuted}
        {...inputProps}
        onFocus={(event) => { setFocused(true); inputProps.onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); inputProps.onBlur?.(event); }}
        style={[styles.fieldInput, inputProps.multiline && styles.fieldInputMultiline, focused && styles.fieldInputFocused,
          !!error && styles.fieldInputError]}
      />
      {error ? (
        <View style={styles.fieldErrorRow}>
          <Icon name="warning" size={16} color={colors.dangerText} />
          <Text style={styles.fieldError}>{error}</Text>
        </View>
      ) : hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

// A label / value pair, e.g. "Phone  0712 345 678"
export function Detail({ label, value, strong }: { label: string; value: ReactNode; strong?: boolean }) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.detail}>
      <Text style={[styles.detailLabel, strong && styles.detailStrong]}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number'
        ? <Text style={[styles.detailValue, strong && styles.detailStrong]}>{value}</Text>
        : value}
    </View>
  );
}

// Text styles the screens share
export const createAdminStyles = (colors: AdminPalette) => StyleSheet.create({
  muted: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  body: { fontSize: 15, lineHeight: 22, color: colors.text },
  strong: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: colors.text },
  warning: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.amberText },
  link: { fontSize: 15, fontWeight: '600', color: colors.link },
  number: { fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm + 2 },
  more: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: space.lg },
});

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 2 },
  pressed: { opacity: 0.75 },

  pageTitleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, flexWrap: 'wrap' },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', color: colors.text, letterSpacing: -0.6 },
  subtitle: { fontSize: 15, lineHeight: 22, color: colors.textMuted },

  section: { gap: space.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, flexWrap: 'wrap' },
  sectionTitle: { fontSize: 19, lineHeight: 25, fontWeight: '700', color: colors.text, letterSpacing: -0.2 },
  sectionSubtitle: { fontSize: 14, lineHeight: 20, color: colors.textMuted },

  panel: {
    backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden',
  },
  panelMuted: { backgroundColor: colors.surfaceMuted },
  panelPadded: { padding: space.lg },
  card: { gap: space.md },
  cardTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700', color: colors.text },

  divider: { height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.border },
  dividerInset: { marginLeft: space.lg },

  row: {
    flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56,
    paddingVertical: space.md, paddingHorizontal: space.lg,
  },
  rowHovered: { backgroundColor: colors.surfaceMuted },
  rowPressed: { backgroundColor: colors.neutralSoft },
  rowIcon: {
    width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.neutralSoft,
  },
  rowLabel: { fontSize: 16, lineHeight: 22, color: colors.text },
  rowLabelStrong: { fontWeight: '700' },
  rowDetail: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  count: { fontSize: 17, fontWeight: '600', color: colors.textMuted, fontVariant: ['tabular-nums'] },
  countStrong: { color: colors.text, fontWeight: '700' },

  chipScroller: { flexGrow: 0 },
  chips: { gap: space.sm, paddingVertical: 2 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    minHeight: 44, paddingHorizontal: 14, borderRadius: 22,
    borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface,
  },
  chipHovered: { backgroundColor: colors.surfaceMuted },
  chipSelected: { borderColor: colors.chipSelected, backgroundColor: colors.chipSelected },
  chipText: { fontSize: 14, fontWeight: '500', color: colors.label },
  chipTextSelected: { fontWeight: '700', color: colors.onChipSelected },
  activeFilter: { alignSelf: 'flex-start', paddingRight: space.md },
  activeFilterText: { fontWeight: '600', color: colors.text },

  search: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 50, paddingLeft: 14,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.inputBg,
  },
  searchInput: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: space.md },
  searchClear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  button: {
    flexDirection: 'row', gap: space.sm, minHeight: 46, paddingHorizontal: 18, borderRadius: radius.md,
    alignItems: 'center', justifyContent: 'center',
  },
  buttonGrow: { flexGrow: 1 },
  buttonPrimary: { backgroundColor: colors.primaryPressed },
  buttonPrimaryHover: { opacity: 0.92 },
  buttonSecondary: { borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.surface },
  buttonDanger: { borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.surface },
  buttonHover: { backgroundColor: colors.surfaceMuted },
  buttonPressed: { opacity: 0.8 },
  buttonOff: { opacity: 0.5 },
  buttonText: { fontSize: 15, fontWeight: '700' },

  textButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 10, borderRadius: radius.sm,
  },
  textButtonHover: { backgroundColor: colors.primarySoft },
  textButtonText: { fontSize: 15, fontWeight: '600', color: colors.link },
  textButtonDanger: { color: colors.dangerText },
  textButtonDangerHover: { backgroundColor: colors.dangerSoft },

  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4,
  },
  pillDot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { fontSize: 13, lineHeight: 18, fontWeight: '600' },

  message: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderRadius: radius.md,
    paddingHorizontal: 14, paddingVertical: space.md, borderLeftWidth: 4,
  },
  messageText: { flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '600' },

  field: { gap: 6 },
  fieldLabel: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: colors.label },
  fieldInput: {
    minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, color: colors.text,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.inputBg,
  },
  fieldInputMultiline: { minHeight: 128, textAlignVertical: 'top' },
  fieldInputFocused: { borderColor: colors.primary, borderWidth: 2, paddingHorizontal: 13 },
  fieldInputError: { borderColor: colors.danger },
  fieldHint: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  fieldErrorRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  fieldError: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color: colors.dangerText },

  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  detail: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md, flexWrap: 'wrap' },
  detailLabel: { fontSize: 15, color: colors.textMuted },
  detailValue: { fontSize: 15, color: colors.text, flexShrink: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  detailStrong: { fontSize: 17, fontWeight: '700', color: colors.text },
});

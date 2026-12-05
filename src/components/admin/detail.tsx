// Pieces the admin detail screens (an order, a product, a return) share:
//   DetailHeader   the big title at the top, with date and status
//   DetailColumns  main + side columns on wide screens
//   Callout        "where this stands and what to do next", in colour and words
//   ActionBar      the main action(s), pinned to the bottom on phones
//   Timeline       a vertical history of what happened, oldest first
//   CustomerQuote  the customer's own words, kept apart from staff notes
//   FigureStrip    a row of named numbers, e.g. On shelf / Owed / Waiting orders
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { radius, space, useAdminLayout, useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import { Message, Panel, toneColors, type Tone } from '@/components/admin/ui';
import { Icon, type IconName } from '@/components/icon';
import { formatDateTime } from '@/utils/format';

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

// Two columns only when both get a comfortable width, and never with large text
export function useDetailColumns() {
  const { contentWidth, largeText } = useAdminLayout();
  return !largeText && contentWidth >= 860;
}

// main: the wide column (items, history); side: the narrow one (actions, details)
export function DetailColumns({ main, side }: { main: ReactNode; side: ReactNode }) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.columns}>
      <View style={styles.main}>{main}</View>
      <View style={styles.side}>{side}</View>
    </View>
  );
}

// eyebrow: a small word above the title ("Order"); meta: date and age;
// badges: status pills; image: a product photo on the left
export function DetailHeader({ eyebrow, title, meta, badges, image }: {
  eyebrow?: string; title: string; meta?: ReactNode; badges?: ReactNode; image?: ReactNode;
}) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.header}>
      {image}
      <View style={styles.headerText}>
        {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {meta && <View style={styles.meta}>{meta}</View>}
        {badges && <View style={styles.badges}>{badges}</View>}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Status and actions
// ---------------------------------------------------------------------------

// A tinted box that says where things stand. children: actions or details.
export function Callout({ tone, icon, title, body, children }: {
  tone: Tone; icon: IconName; title: string; body?: string; children?: ReactNode;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  const look = toneColors(colors, tone);
  return (
    <View style={[styles.callout, { backgroundColor: look.bg, borderLeftColor: look.accent }]}>
      <View style={styles.calloutTop} accessible accessibilityLabel={body ? `${title}. ${body}` : title}>
        <Icon name={icon} size={22} color={look.fg} />
        <View style={styles.flex}>
          <Text style={[styles.calloutTitle, { color: look.fg }]}>{title}</Text>
          {!!body && <Text style={styles.calloutBody}>{body}</Text>}
        </View>
      </View>
      {children}
    </View>
  );
}

// The main action(s) of a detail screen. Pass it to AdminScreen's footer on
// phones (it then sits above the home indicator and the keyboard), or put it
// in the side column on wide screens. message: the result of the last action.
export function ActionBar({ message, hint, children }: {
  message?: { tone: 'success' | 'error'; text: string } | null; hint?: string; children?: ReactNode;
}) {
  const styles = useAdminStyles(createStyles);
  return (
    <View style={styles.actionBar}>
      {message && <Message tone={message.tone} text={message.text} />}
      {children && <View style={styles.actionButtons}>{children}</View>}
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </View>
  );
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

export type TimelineEntry = {
  key: string | number;
  title: string; // what happened, e.g. "Marked as shipped"
  time: Date;
  detail?: string; // e.g. "Units put back into stock"
  note?: { label: string; text: string }; // a staff note, always labelled
  tone?: Tone; // colour of the dot
};

// A simple vertical timeline, oldest first. The newest entry gets a ring.
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <Panel padded>
      {entries.map((entry, index) => {
        const last = index === entries.length - 1;
        const dot = toneColors(colors, entry.tone ?? 'neutral').accent;
        const label = [entry.title, formatDateTime(entry.time), entry.detail, entry.note && `${entry.note.label}: ${entry.note.text}`]
          .filter(Boolean).join('. ');
        return (
          <View key={entry.key} style={styles.entry} accessible accessibilityLabel={label}>
            <View style={styles.rail}>
              <View style={[styles.dot, { backgroundColor: dot }, last && [styles.dotLatest, { borderColor: dot }]]} />
              {!last && <View style={styles.line} />}
            </View>
            <View style={[styles.entryBody, !last && styles.entryGap]}>
              <Text style={styles.entryTitle}>{entry.title}</Text>
              <Text style={styles.entryTime}>{formatDateTime(entry.time)}</Text>
              {!!entry.detail && <Text style={styles.entryDetail}>{entry.detail}</Text>}
              {entry.note && (
                <View style={styles.note}>
                  <Text style={styles.noteLabel}>{entry.note.label}</Text>
                  <Text style={styles.noteText}>{entry.note.text}</Text>
                </View>
              )}
            </View>
          </View>
        );
      })}
    </Panel>
  );
}

// What the customer wrote, word for word. Looks different from staff notes
// (a quote bar and its own label) so nobody mixes the two up.
export function CustomerQuote({ text }: { text: string }) {
  const styles = useAdminStyles(createStyles);
  const empty = !text.trim();
  return (
    <View style={styles.quote}>
      <Text style={styles.quoteLabel}>In the customer’s words</Text>
      <Text style={empty ? styles.entryDetail : styles.quoteText}>{empty ? 'They didn’t add any details.' : `“${text.trim()}”`}</Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Figures
// ---------------------------------------------------------------------------

// fullValue: the exact number, for screen readers, when value is shortened (KSh 2.34M)
export type Figure = { label: string; value: string; fullValue?: string; note?: string; warn?: boolean };

// What a screen reader says: "Orders: 35. Up 13% on the 7 days before".
// A figure shown as "—" says only its note ("Paid: Payments not connected yet").
function spokenFigure(figure: Figure) {
  if (figure.value === '—') return `${figure.label}: ${figure.note ?? 'none'}`;
  return `${figure.label}: ${figure.fullValue ?? figure.value}${figure.note ? `. ${figure.note}` : ''}`;
}

// Named numbers side by side. Narrower than wrapBelow, they go two to a row;
// with large text, one per row.
export function FigureStrip({ figures, wrapBelow = 560 }: { figures: Figure[]; wrapBelow?: number }) {
  const styles = useAdminStyles(createStyles);
  const { contentWidth, largeText } = useAdminLayout();
  const perRow = largeText ? 1 : contentWidth >= wrapBelow ? figures.length : 2;
  const rows: Figure[][] = [];
  for (let i = 0; i < figures.length; i += perRow) rows.push(figures.slice(i, i + perRow));

  return (
    <Panel>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={[styles.figuresRow, rowIndex > 0 && styles.figureBorderTop]}>
          {row.map((figure, index) => (
            <View key={figure.label} style={[styles.figure, index > 0 && styles.figureBorderLeft]}
              accessible accessibilityLabel={spokenFigure(figure)}>
              <Text style={[styles.figureLabel, figure.warn && styles.warn]}>{figure.label}</Text>
              <View>
                <Text style={[styles.figureValue, figure.warn && styles.warn]}>{figure.value}</Text>
                {!!figure.note && <Text style={styles.figureNote}>{figure.note}</Text>}
              </View>
            </View>
          ))}
        </View>
      ))}
    </Panel>
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: 2 },
  warn: { color: colors.amberText },
  hint: { fontSize: 14, lineHeight: 20, color: colors.textMuted },

  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  main: { flex: 1, minWidth: 0, gap: 28 },
  side: { width: 360, gap: 28 },

  header: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  headerText: { flex: 1, minWidth: 0, gap: 6 },
  eyebrow: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.6 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: colors.text, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.md, rowGap: 4 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: 2 },

  callout: { gap: space.md, padding: space.lg, borderRadius: radius.md, borderLeftWidth: 4 },
  calloutTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  calloutTitle: { fontSize: 17, lineHeight: 23, fontWeight: '700' },
  calloutBody: { fontSize: 15, lineHeight: 22, color: colors.text },

  actionBar: { gap: space.md },
  actionButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm + 2 },

  entry: { flexDirection: 'row', gap: space.md },
  rail: { width: 16, alignItems: 'center' },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 5 },
  dotLatest: { width: 16, height: 16, borderRadius: 8, marginTop: 3, borderWidth: 3, backgroundColor: colors.surface },
  line: { flex: 1, width: 2, marginTop: 4, backgroundColor: colors.border },
  entryBody: { flex: 1, minWidth: 0, gap: 2 },
  entryGap: { paddingBottom: space.lg + 2 },
  entryTitle: { fontSize: 16, lineHeight: 22, fontWeight: '600', color: colors.text },
  entryTime: { fontSize: 14, lineHeight: 20, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  entryDetail: { fontSize: 15, lineHeight: 22, color: colors.label },
  note: { marginTop: 6, gap: 2, padding: space.md, borderRadius: radius.sm, backgroundColor: colors.neutralSoft },
  noteLabel: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.textMuted },
  noteText: { fontSize: 15, lineHeight: 22, color: colors.text },

  quote: { gap: 4, paddingLeft: space.md, borderLeftWidth: 3, borderLeftColor: colors.borderStrong },
  quoteLabel: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.4 },
  quoteText: { fontSize: 17, lineHeight: 26, color: colors.text },

  figuresRow: { flexDirection: 'row' },
  figure: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 14, paddingHorizontal: space.lg, justifyContent: 'space-between' },
  figureBorderLeft: { borderLeftWidth: 1, borderLeftColor: colors.border },
  figureBorderTop: { borderTopWidth: 1, borderTopColor: colors.border },
  figureLabel: { fontSize: 14, lineHeight: 19, color: colors.textMuted },
  figureValue: { fontSize: 22, lineHeight: 28, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  figureNote: { fontSize: 13, lineHeight: 18, color: colors.textMuted },
});

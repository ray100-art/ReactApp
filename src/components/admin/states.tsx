// What an admin screen shows while data loads, when loading fails, or when a
// list is empty. Same idea as the shop's states, in the admin colours.
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { space, radius, useAdminStyles, useAdminTheme, type AdminPalette } from '@/components/admin/theme';
import { ActionButton } from '@/components/admin/ui';
import { Icon, type IconName } from '@/components/icon';

// A spinner with words, so it's clear what is loading
export function AdminLoading({ label }: { label: string }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={styles.body}>{label}…</Text>
    </View>
  );
}

// Loading failed and there's nothing older to show
export function AdminError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <View style={styles.panel} accessibilityRole="alert">
      <View style={[styles.iconCircle, { backgroundColor: colors.dangerSoft }]}>
        <Icon name="warning" size={28} color={colors.dangerText} />
      </View>
      <Text style={styles.title}>Couldn’t load this</Text>
      <Text style={styles.body}>{message || 'Something went wrong. Please try again.'}</Text>
      <View style={styles.action}>
        <ActionButton label="Try again" icon="refresh" variant="secondary" onPress={onRetry} />
      </View>
    </View>
  );
}

// Nothing to list. Say why, and offer a way out when there is one.
export function AdminEmpty({ icon, title, body, actionLabel, onAction }: {
  icon: IconName; title: string; body: string; actionLabel?: string; onAction?: () => void;
}) {
  const styles = useAdminStyles(createStyles);
  const { colors } = useAdminTheme();
  return (
    <View style={styles.panel}>
      <View style={[styles.iconCircle, { backgroundColor: colors.neutralSoft }]}>
        <Icon name={icon} size={28} color={colors.textMuted} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {actionLabel && onAction && (
        <View style={styles.action}>
          <ActionButton label={actionLabel} variant="secondary" onPress={onAction} />
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: AdminPalette) => StyleSheet.create({
  loading: { alignItems: 'center', justifyContent: 'center', gap: space.md, paddingVertical: 56 },
  panel: {
    alignItems: 'center', gap: space.sm, paddingVertical: 40, paddingHorizontal: space.xl,
    backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
  },
  iconCircle: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: space.xs },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '700', color: colors.text, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: colors.textMuted, textAlign: 'center', maxWidth: 460 },
  action: { marginTop: space.sm },
});

import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppColors } from '@/constants/colors';

// What a screen shows while data loads, when loading fails, or when there's
// nothing to show. Every list in the shop uses these, so they behave the same.

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return (
    <View style={styles.box} accessibilityLabel={label} accessibilityRole="progressbar">
      <ActivityIndicator color={AppColors.primary} size="large" />
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.body}>{message}</Text>
      <Pressable onPress={onRetry} hitSlop={8} accessibilityRole="button" style={styles.action}>
        <Text style={styles.actionText}>Try again</Text>
      </Pressable>
    </View>
  );
}

export function EmptyState({
  emoji,
  title,
  body,
  actionLabel,
  onAction,
}: {
  emoji: string;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.box}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {actionLabel && onAction && (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
          <Text style={styles.buttonText}>{actionLabel}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 8,
  },
  emoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: AppColors.text,
    textAlign: 'center',
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    color: AppColors.textMuted,
    textAlign: 'center',
  },
  action: {
    marginTop: 8,
  },
  actionText: {
    fontSize: 15,
    fontWeight: '600',
    color: AppColors.primary,
  },
  button: {
    marginTop: 16,
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    backgroundColor: AppColors.primaryPressed,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: AppColors.white,
  },
});

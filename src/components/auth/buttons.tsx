import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppColors } from '@/constants/colors';

// The main action on a screen: "Sign in", "Create account", ...
// While `loading` is true it shows a spinner and can't be pressed again
// (stops double sign-ups or double orders from a second tap).
export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  loading = false,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.primary,
        pressed && styles.primaryPressed,
        disabled && !loading && styles.primaryDisabled,
      ]}>
      {loading ? (
        <ActivityIndicator color={AppColors.white} />
      ) : (
        <Text style={styles.primaryText}>{title}</Text>
      )}
    </Pressable>
  );
}

// Follows Google's official light-theme button style (not our app colours),
// so users recognise it instantly. Allowed labels include
// "Continue with Google", "Sign in with Google" and "Sign up with Google".
export function GoogleButton({ label, onPress, loading = false, disabled = false }: {
  label: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [styles.google, pressed && styles.googlePressed]}>
      {loading ? <ActivityIndicator color={AppColors.primaryPressed} /> : <Image
        source={require('@/assets/images/google-logo.png')}
        style={styles.googleIcon}
        resizeMode="contain"
      />}
      <Text style={styles.googleText}>{label}</Text>
    </Pressable>
  );
}

// A small blue text button, e.g. "Forgot password?" or "Sign up"
export function TextLink({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="link">
      <Text style={styles.link}>{title}</Text>
    </Pressable>
  );
}

// The "──── or ────" line between the Google button and the form
export function OrDivider() {
  return (
    <View style={styles.divider}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>or</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  primary: {
    height: 52,
    borderRadius: 12,
    backgroundColor: AppColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPressed: {
    backgroundColor: AppColors.primaryPressed,
  },
  primaryDisabled: {
    opacity: 0.5,
  },
  primaryText: {
    color: AppColors.white,
    fontSize: 16,
    fontWeight: '600',
  },

  google: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#747775',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  googlePressed: {
    backgroundColor: '#F2F2F2',
  },
  googleIcon: {
    width: 20,
    height: 20,
  },
  googleText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#1F1F1F',
  },

  link: {
    fontSize: 14,
    fontWeight: '600',
    color: AppColors.primary,
  },

  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: AppColors.border,
  },
  dividerText: {
    fontSize: 14,
    color: AppColors.textMuted,
  },
});

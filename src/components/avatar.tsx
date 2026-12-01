import { StyleSheet, Text, View } from 'react-native';

import { AuthColors } from '@/components/auth/theme';
import { getInitials } from '@/utils/user';

// A round badge with the person's initials, e.g. "JW".
// Shows "?" when we don't know their name yet.
export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  const initials = getInitials(name);

  return (
    <View
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Text style={[styles.text, { fontSize: size * 0.38 }]}>{initials || '?'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: AuthColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: AuthColors.white,
    fontWeight: '700',
  },
});

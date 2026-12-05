import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';

const mark = require('@/assets/images/sokoni-mark.png');

// The Sokoni logo: the green bag tile, optionally with the name beside it.
// The tile is drawn by scripts/make-logo.py (run it again to change the design).
export function SokoniLogo({ size = 32, withName = true }: { size?: number; withName?: boolean }) {
  const styles = useThemedStyles(createStyles);

  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Sokoni">
      <Image source={mark} style={{ width: size, height: size }} contentFit="contain" />
      {withName && (
        <Text style={[styles.name, { fontSize: size * 0.72, letterSpacing: -size * 0.02 }]}>
          Sokoni
        </Text>
      )}
    </View>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontWeight: '800',
    color: AppColors.link,
  },
});

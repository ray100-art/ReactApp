import { Image } from 'expo-image';
import { StyleSheet, View, type ImageStyle, type StyleProp } from 'react-native';

import { Icon } from '@/components/icon';
import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import type { Photo } from '@/data/shop-api';

// A product (or category) photo that fills the box it's given and is cropped
// to fit. While it loads, and when a product has no photo, a grey box shows.
export function ProductImage({ source, style }: { source?: Photo; style?: StyleProp<ImageStyle> }) {
  const styles = useThemedStyles(createStyles);
  const { colors: AppColors } = useAppearance();

  if (!source) {
    return (
      <View style={[styles.box, styles.placeholder, style]}>
        <Icon name="image" size={28} color={AppColors.placeholder} />
      </View>
    );
  }
  return (
    <Image
      source={source}
      style={[styles.box, style]}
      contentFit="cover"
      transition={150}
      accessibilityIgnoresInvertColors
    />
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  box: {
    backgroundColor: AppColors.border,
    overflow: 'hidden',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

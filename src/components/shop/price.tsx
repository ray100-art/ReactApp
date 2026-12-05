import { StyleSheet, Text, View } from 'react-native';

import type { Palette } from '@/constants/colors';
import { useThemedStyles } from '@/context/appearance';
import { discountPercent, formatPrice } from '@/utils/format';

// "KSh 899  KSh 1,500  -40%": the price, the crossed-out old price and the saving.
export function Price({
  price,
  originalPrice,
  size = 'medium',
}: {
  price: number;
  originalPrice?: number;
  size?: 'medium' | 'large';
}) {
  const styles = useThemedStyles(createStyles);

  const percent = discountPercent(price, originalPrice);
  const large = size === 'large';

  return (
    <View style={styles.row}>
      <Text style={[styles.price, large && styles.priceLarge, percent > 0 && styles.onSale]}>
        {formatPrice(price)}
      </Text>
      {percent > 0 && (
        <>
          <Text
            style={[styles.was, large && styles.wasLarge]}
            accessibilityLabel={`was ${formatPrice(originalPrice!)}`}>
            {formatPrice(originalPrice!)}
          </Text>
          <View style={styles.badge}>
            <Text style={[styles.badgeText, large && styles.badgeTextLarge]}>-{percent}%</Text>
          </View>
        </>
      )}
    </View>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 6,
    rowGap: 2,
  },
  price: {
    fontSize: 16,
    fontWeight: '700',
    color: AppColors.text,
  },
  priceLarge: {
    fontSize: 26,
  },
  onSale: {
    color: AppColors.deal,
  },
  was: {
    fontSize: 12,
    color: AppColors.textMuted,
    textDecorationLine: 'line-through',
  },
  wasLarge: {
    fontSize: 15,
  },
  badge: {
    backgroundColor: AppColors.dealSoft,
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: AppColors.deal,
  },
  badgeTextLarge: {
    fontSize: 13,
  },
});

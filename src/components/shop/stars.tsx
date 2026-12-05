// Star ratings.
//   Stars       shows a rating as five stars, e.g. ★★★★☆ for 4
//   StarPicker  five big stars to tap when writing a review, with a word
//               for the choice ("Very good")
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Palette } from '@/constants/colors';
import { useAppearance, useThemedStyles } from '@/context/appearance';
import { RATING_WORDS } from '@/data/reviews-api';

// rating: 0 to 5. Averages like 4.3 are shown to the nearest whole star; the
// exact number is written next to the stars where it matters.
export function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  const styles = useThemedStyles(createStyles);
  const filled = Math.round(rating);
  return (
    <Text style={[styles.stars, { fontSize: size, lineHeight: Math.round(size * 1.3) }]}
      accessibilityLabel={`${rating} out of 5 stars`} accessibilityRole="image">
      {'★'.repeat(filled)}
      <Text style={styles.empty}>{'★'.repeat(5 - filled)}</Text>
    </Text>
  );
}

export function StarPicker({ value, onChange, disabled = false }: { value: number; onChange: (value: number) => void; disabled?: boolean }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useAppearance();
  return (
    <View style={styles.picker}>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Your rating">
        {[1, 2, 3, 4, 5].map((stars) => (
          <Pressable key={stars} disabled={disabled} onPress={() => onChange(stars)}
            accessibilityRole="radio" accessibilityLabel={`${stars} ${stars === 1 ? 'star' : 'stars'}, ${RATING_WORDS[stars]}`}
            accessibilityState={{ checked: value === stars, disabled }}
            style={({ pressed }) => [styles.starButton, pressed && styles.pressed]}>
            <Text style={[styles.bigStar, { color: stars <= value ? colors.star : colors.placeholder }]}>★</Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.word}>{value ? RATING_WORDS[value] : 'Tap a star to rate'}</Text>
    </View>
  );
}

const createStyles = (AppColors: Palette) => StyleSheet.create({
  stars: { color: AppColors.star, letterSpacing: 1 },
  empty: { color: AppColors.placeholder }, // grey enough to see on white and on dark cards
  picker: { gap: 4 },
  row: { flexDirection: 'row', gap: 4 },
  // 44 x 44: easy to hit with a thumb
  starButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  pressed: { backgroundColor: AppColors.inputBg },
  bigStar: { fontSize: 32, lineHeight: 38 },
  word: { fontSize: 14, fontWeight: '600', color: AppColors.label },
});

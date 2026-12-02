import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppScreen } from '@/components/app-screen';
import { ErrorState, LoadingState } from '@/components/shop/states';
import { AppColors } from '@/constants/colors';
import { getCategories } from '@/data/shop-api';
import { useQuery } from '@/hooks/use-query';

// Every category as a big tappable tile, three per row
export default function CategoriesScreen() {
  const { data, isLoading, error, retry } = useQuery(() => getCategories(), []);

  return (
    <AppScreen inTabs>
      <Text style={styles.title} accessibilityRole="header">
        Categories
      </Text>

      {isLoading ? (
        <LoadingState label="Loading categories" />
      ) : error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : (
        <View style={styles.grid}>
          {data?.map((category) => (
            <View key={category.id} style={styles.cell}>
              <Pressable
                onPress={() =>
                  router.push({ pathname: '/category/[id]', params: { id: category.id } })
                }
                accessibilityRole="button"
                style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}>
                <View style={[styles.icon, { backgroundColor: category.color }]}>
                  <Text style={styles.emoji}>{category.emoji}</Text>
                </View>
                <Text style={styles.name} numberOfLines={2}>
                  {category.name}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: AppColors.text,
    letterSpacing: -0.5,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -5,
  },
  cell: {
    width: '33.33%',
    padding: 5,
  },
  tile: {
    backgroundColor: AppColors.white,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 8,
  },
  tilePressed: {
    opacity: 0.85,
  },
  icon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 28,
  },
  name: {
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '500',
    textAlign: 'center',
    color: AppColors.text,
    minHeight: 34,
  },
});

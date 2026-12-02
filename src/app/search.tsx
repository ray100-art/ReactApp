import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppScreen, goBackOrHome } from '@/components/app-screen';
import { ProductGrid } from '@/components/shop/product-card';
import { EmptyState, ErrorState, LoadingState } from '@/components/shop/states';
import { AppColors } from '@/constants/colors';
import { getProducts } from '@/data/shop-api';
import { useQuery } from '@/hooks/use-query';

const POPULAR_SEARCHES = ['earbuds', 'sneakers', 'kettle', 'dress', 'power bank', 'teddy'];

// Type to search. Results update a moment after you stop typing.
// The search text is kept in the address (/search?q=kettle) so it survives
// going to a product and back, and can be shared as a link on the web.
export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const [text, setText] = useState(params.q ?? '');
  const query = useDebounced(text.trim(), 300);

  useEffect(() => {
    router.setParams({ q: query || undefined });
  }, [query]);

  const results = useQuery(
    () => (query ? getProducts({ query }) : Promise.resolve([])),
    [query],
  );

  return (
    <AppScreen>
      <View style={styles.searchRow}>
        <Pressable
          onPress={goBackOrHome}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.back}>
          <Text style={styles.backIcon}>←</Text>
        </Pressable>
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Search products"
            placeholderTextColor={AppColors.placeholder}
            style={styles.input}
            autoFocus
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Search products"
          />
          {text.length > 0 && (
            <Pressable
              onPress={() => setText('')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Clear search">
              <Text style={styles.clear}>✕</Text>
            </Pressable>
          )}
        </View>
      </View>

      {!query ? (
        // Nothing typed yet: suggest a few searches
        <View style={styles.suggestions}>
          <Text style={styles.suggestionsTitle}>Popular searches</Text>
          <View style={styles.chips}>
            {POPULAR_SEARCHES.map((term) => (
              <Pressable
                key={term}
                onPress={() => setText(term)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}>
                <Text style={styles.chipText}>{term}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : results.isLoading ? (
        <LoadingState label="Searching" />
      ) : results.error ? (
        <ErrorState message={results.error} onRetry={results.retry} />
      ) : results.data?.length === 0 ? (
        <EmptyState
          emoji="🔎"
          title={`No results for “${query}”`}
          body="Check the spelling, or try a more general word like “shoes” or “phone”."
        />
      ) : (
        <>
          <Text style={styles.count} accessibilityLiveRegion="polite">
            {results.data?.length} {results.data?.length === 1 ? 'result' : 'results'}
          </Text>
          <ProductGrid products={results.data ?? []} />
        </>
      )}
    </AppScreen>
  );
}

// Waits until `value` has stopped changing for `delay` ms, then returns it.
// Stops us searching after every single key press.
function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  back: {
    width: 40,
    height: 44,
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 24,
    color: AppColors.text,
  },
  searchBox: {
    flex: 1,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: AppColors.primary,
    backgroundColor: AppColors.white,
  },
  searchIcon: {
    fontSize: 16,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 16,
    color: AppColors.text,
    outlineWidth: 0, // web only: the green border already shows it's focused
  },
  clear: {
    fontSize: 16,
    color: AppColors.textMuted,
  },
  suggestions: {
    gap: 12,
  },
  suggestionsTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: AppColors.label,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: AppColors.white,
    borderWidth: 1,
    borderColor: AppColors.border,
  },
  chipPressed: {
    backgroundColor: AppColors.inputBg,
  },
  chipText: {
    fontSize: 14,
    color: AppColors.text,
  },
  count: {
    fontSize: 14,
    color: AppColors.textMuted,
    marginBottom: -8,
  },
});

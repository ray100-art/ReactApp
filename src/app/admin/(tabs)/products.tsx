import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ListSummary, ShowMore } from '@/components/admin/lists';
import { ProductList } from '@/components/admin/product-list';
import { AdminEmpty, AdminError, AdminLoading } from '@/components/admin/states';
import { space } from '@/components/admin/theme';
import { ActionButton, FilterChips, Message, PageTitle, SearchBox } from '@/components/admin/ui';
import { getAdminProducts, PRODUCT_FILTERS, type ProductFilter } from '@/data/admin-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

const PAGE = 60; // rows drawn at a time; the rest appear with "Show more"

const EMPTY_TEXT: Record<ProductFilter, string> = {
  all: 'No products yet. Add your first one with Add product.',
  owed: 'Nothing is owed to customers.',
  low: 'Nothing is running low.',
  off_sale: 'Every product is on sale.',
  no_backorder: 'Every product takes backorders.',
};

// Every product, including those off sale. Tap one to restock, count stock,
// change its price or details, or see its stock history. "Add product" opens
// the form for a new one (src/app/admin/product/new.tsx). The rows themselves are drawn
// by components/admin/product-list.tsx.
export default function AdminProducts() {
  const params = useLocalSearchParams<{ filter?: string }>();
  const filter: ProductFilter = PRODUCT_FILTERS.some((f) => f.id === params.filter) ? (params.filter as ProductFilter) : 'all';

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setShown(PAGE);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: products, error, isLoading, isRefreshing, reload } = useAdminQuery(
    useCallback(() => getAdminProducts(filter, query), [filter, query]),
  );

  function chooseFilter(next: ProductFilter) {
    setShown(PAGE);
    router.setParams({ filter: next });
  }

  const total = products?.length ?? 0;
  const summary = total > shown
    ? `Showing ${shown} of ${total} products`
    : `${total} ${total === 1 ? 'product' : 'products'}`;

  return (
    <AdminScreen inTabs>
      <PageTitle title="Products" subtitle="Stock, prices and what customers are owed."
        action={<ActionButton label="Add product" icon="add" onPress={() => router.push('/admin/product/new')} />} />

      <View style={styles.controls}>
        <SearchBox value={search} onChange={setSearch} label="Search products" placeholder="Product name or code" />
        <FilterChips label="Show products" options={PRODUCT_FILTERS} value={filter} onChange={chooseFilter} />
      </View>

      {isLoading && <AdminLoading label="Loading products" />}
      {!isLoading && !products && <AdminError message={error} onRetry={reload} />}
      {products && products.length === 0 && (
        <AdminEmpty icon="tag" title={query ? 'No matching products' : 'Nothing here'}
          body={query ? 'Try another name or code.' : EMPTY_TEXT[filter]}
          actionLabel={filter !== 'all' ? 'Show all products' : undefined}
          onAction={filter !== 'all' ? () => chooseFilter('all') : undefined} />
      )}
      {products && products.length > 0 && (
        <View style={styles.list}>
          <ListSummary text={summary} isRefreshing={isRefreshing} />
          {!!error && <Message tone="error" text={`Showing the last list loaded. ${error}`} />}
          <ProductList products={products.slice(0, shown)} />
          {total > shown && (
            <ShowMore label={`Show more (${total - shown} left)`} onPress={() => setShown((value) => value + PAGE)} />
          )}
        </View>
      )}
    </AdminScreen>
  );
}

const styles = StyleSheet.create({
  controls: { gap: space.md },
  list: { gap: space.md },
});

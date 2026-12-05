import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ListSummary, ShowMore } from '@/components/admin/lists';
import { OrderList } from '@/components/admin/order-list';
import { AdminEmpty, AdminError, AdminLoading } from '@/components/admin/states';
import { space } from '@/components/admin/theme';
import { FilterChips, Message, PageTitle, SearchBox } from '@/components/admin/ui';
import { getAdminOrders, ORDER_FILTERS, ORDER_PAGE_SIZE, type OrderFilter } from '@/data/admin-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

const EMPTY_TEXT: Record<OrderFilter, string> = {
  ready: 'Nothing is ready to ship right now.',
  waiting: 'No orders are waiting for stock.',
  pending_payment: 'No orders are waiting for payment.',
  processing: 'No orders are being processed.',
  shipped: 'No orders are on the way.',
  delivered: 'No delivered orders yet.',
  cancelled: 'No cancelled orders.',
  all: 'No orders yet.',
};

// All orders, by what needs doing. The filter lives in the address
// (/admin/orders?filter=ready), so Overview can link straight to a list.
// The rows themselves are drawn by components/admin/order-list.tsx.
export default function AdminOrders() {
  const params = useLocalSearchParams<{ filter?: string }>();
  const filter: OrderFilter = ORDER_FILTERS.some((f) => f.id === params.filter) ? (params.filter as OrderFilter) : 'ready';

  const [search, setSearch] = useState('');
  const [query, setQuery] = useState(''); // the search, once typing pauses
  const [limit, setLimit] = useState(ORDER_PAGE_SIZE);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search);
      setLimit(ORDER_PAGE_SIZE);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: orders, error, isLoading, isRefreshing, reload } = useAdminQuery(
    useCallback(() => getAdminOrders(filter, query, limit), [filter, query, limit]),
  );

  function chooseFilter(next: OrderFilter) {
    setLimit(ORDER_PAGE_SIZE);
    router.setParams({ filter: next });
  }

  // The server sends at most `limit` orders, so a full page may have more behind it
  const hasMore = !!orders && orders.length >= limit;
  const count = orders?.length ?? 0;
  const summary = hasMore ? `Showing the first ${count} orders` : `${count} ${count === 1 ? 'order' : 'orders'}`;

  return (
    <AdminScreen inTabs>
      <PageTitle title="Orders" subtitle="Orders still to send are listed oldest first." />

      <View style={styles.controls}>
        <SearchBox value={search} onChange={setSearch} label="Search orders"
          placeholder="Order number, phone or name" />
        <FilterChips label="Show orders" options={ORDER_FILTERS} value={filter} onChange={chooseFilter} />
      </View>

      {isLoading && <AdminLoading label="Loading orders" />}
      {!isLoading && !orders && <AdminError message={error} onRetry={reload} />}
      {orders && orders.length === 0 && (
        <AdminEmpty icon="receipt" title={query ? 'No matching orders' : 'Nothing here'}
          body={query ? 'Try another order number, phone or name.' : EMPTY_TEXT[filter]}
          actionLabel={filter !== 'all' ? 'Show all orders' : undefined}
          onAction={filter !== 'all' ? () => chooseFilter('all') : undefined} />
      )}
      {orders && orders.length > 0 && (
        <View style={styles.list}>
          <ListSummary text={summary} isRefreshing={isRefreshing} />
          {!!error && <Message tone="error" text={`Showing the last list loaded. ${error}`} />}
          <OrderList orders={orders} showPhone={!!query} />
          {hasMore && <ShowMore label="Show more orders" onPress={() => setLimit((value) => value + ORDER_PAGE_SIZE)} />}
        </View>
      )}
    </AdminScreen>
  );
}

const styles = StyleSheet.create({
  controls: { gap: space.md },
  list: { gap: space.md },
});

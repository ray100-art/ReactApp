import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ListSummary, ShowMore } from '@/components/admin/lists';
import { ReturnList } from '@/components/admin/return-list';
import { AdminEmpty, AdminError, AdminLoading } from '@/components/admin/states';
import { space } from '@/components/admin/theme';
import { FilterChips, Message } from '@/components/admin/ui';
import { getAdminReturns, RETURN_FILTERS, RETURN_PAGE_SIZE, type ReturnFilter } from '@/data/admin-api';
import { useAdminQuery } from '@/hooks/use-admin-query';

const EMPTY_TEXT: Record<ReturnFilter, string> = {
  open: 'Every return request has been handled.',
  requested: 'No new return requests.',
  approved: 'No approved returns are waiting for goods.',
  received: 'No refunds are due.',
  refunded: 'No refunded returns yet.',
  declined: 'No declined returns.',
  all: 'No return requests yet.',
};

// Return requests from customers. "To handle" = anything not finished yet,
// oldest first. Shows RETURN_PAGE_SIZE at a time, with "Show more" below.
// The rows are drawn by components/admin/return-list.tsx.
export default function AdminReturns() {
  const params = useLocalSearchParams<{ filter?: string }>();
  const filter: ReturnFilter = RETURN_FILTERS.some((f) => f.id === params.filter) ? (params.filter as ReturnFilter) : 'open';
  const [limit, setLimit] = useState(RETURN_PAGE_SIZE);
  const { data, error, isLoading, isRefreshing, reload } = useAdminQuery(
    useCallback(() => getAdminReturns(filter, limit), [filter, limit]),
  );
  const returns = data?.returns;

  function chooseFilter(next: ReturnFilter) {
    setLimit(RETURN_PAGE_SIZE);
    router.setParams({ filter: next });
  }

  // The totals come from the database, not from the rows loaded so far
  const total = data?.total ?? 0;
  const shown = returns?.length ?? 0;
  const hasMore = shown < total;
  const fresh = filter !== 'requested' && data && data.newCount > 0 ? ` · ${data.newCount} new` : '';
  const summary = (hasMore ? `Showing ${shown} of ${total} returns` : `${total} ${total === 1 ? 'return' : 'returns'}`) + fresh;

  return (
    <AdminScreen title="Returns">
      <FilterChips label="Show returns" options={RETURN_FILTERS} value={filter}
        onChange={chooseFilter} />
      {isLoading && <AdminLoading label="Loading returns" />}
      {!isLoading && !returns && <AdminError message={error} onRetry={reload} />}
      {returns && returns.length === 0 && (
        <AdminEmpty icon="returns" title="No returns here" body={EMPTY_TEXT[filter]}
          actionLabel={filter !== 'all' ? 'Show all returns' : undefined}
          onAction={filter !== 'all' ? () => chooseFilter('all') : undefined} />
      )}
      {returns && returns.length > 0 && (
        <View style={styles.list}>
          <ListSummary text={summary} isRefreshing={isRefreshing} />
          {!!error && <Message tone="error" text={`Showing the last list loaded. ${error}`} />}
          <ReturnList returns={returns} />
          {hasMore && <ShowMore label="Show more returns" onPress={() => setLimit((value) => value + RETURN_PAGE_SIZE)} />}
        </View>
      )}
    </AdminScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
});

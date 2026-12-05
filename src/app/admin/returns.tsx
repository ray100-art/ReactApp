import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminScreen } from '@/components/admin/admin-screen';
import { ListSummary } from '@/components/admin/lists';
import { ReturnList } from '@/components/admin/return-list';
import { AdminEmpty, AdminError, AdminLoading } from '@/components/admin/states';
import { space } from '@/components/admin/theme';
import { FilterChips, Message } from '@/components/admin/ui';
import { getAdminReturns, RETURN_FILTERS, type ReturnFilter } from '@/data/admin-api';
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
// oldest first. The rows are drawn by components/admin/return-list.tsx.
export default function AdminReturns() {
  const params = useLocalSearchParams<{ filter?: string }>();
  const filter: ReturnFilter = RETURN_FILTERS.some((f) => f.id === params.filter) ? (params.filter as ReturnFilter) : 'open';
  const { data: returns, error, isLoading, isRefreshing, reload } = useAdminQuery(
    useCallback(() => getAdminReturns(filter), [filter]),
  );

  const count = returns?.length ?? 0;
  const fresh = returns?.filter((item) => item.status === 'requested').length ?? 0;
  const summary = `${count} ${count === 1 ? 'return' : 'returns'}` + (fresh > 0 && filter !== 'requested' ? ` · ${fresh} new` : '');

  return (
    <AdminScreen title="Returns">
      <FilterChips label="Show returns" options={RETURN_FILTERS} value={filter}
        onChange={(next) => router.setParams({ filter: next })} />
      {isLoading && <AdminLoading label="Loading returns" />}
      {!isLoading && !returns && <AdminError message={error} onRetry={reload} />}
      {returns && returns.length === 0 && (
        <AdminEmpty icon="returns" title="No returns here" body={EMPTY_TEXT[filter]}
          actionLabel={filter !== 'all' ? 'Show all returns' : undefined}
          onAction={filter !== 'all' ? () => router.setParams({ filter: 'all' }) : undefined} />
      )}
      {returns && returns.length > 0 && (
        <View style={styles.list}>
          <ListSummary text={summary} isRefreshing={isRefreshing} />
          {!!error && <Message tone="error" text={`Showing the last list loaded. ${error}`} />}
          <ReturnList returns={returns} />
        </View>
      )}
    </AdminScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
});
